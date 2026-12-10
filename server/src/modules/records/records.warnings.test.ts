import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app.js'
import { config } from '../../shared/config.js'
import { parseDateOnly, todayDateOnly } from '../../shared/date-only.js'
import { prisma } from '../../shared/prisma.js'
import { hasTestDatabase, resetDatabase } from '../../test/db.js'
import { clearMailbox, latestVerificationToken } from '../../test/mailbox.js'
import { completeWithProviders } from '../ai/ai.providers.js'

vi.mock('../ai/ai.providers.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../ai/ai.providers.js')>()),
  completeWithProviders: vi.fn(),
}))

const app = createApp()

type Agent = ReturnType<typeof request.agent>

const password = 'analytical-engine'

interface CategoryBody {
  id: string
  name: string
  type: 'EXPENSE' | 'INCOME'
}

interface WarningBody {
  type: 'UNUSUAL_SPENDING' | 'DUPLICATE'
  message: string
}

async function signedInAgent(email = 'ada@example.com'): Promise<Agent> {
  const agent = request.agent(app)

  await agent.post('/api/auth/sign-up').send({ name: 'Ada Lovelace', email, password })
  const token = await latestVerificationToken()
  await agent.post('/api/auth/verify-email').send({ token })
  await agent.post('/api/auth/sign-in').send({ email, password })

  return agent
}

async function categoryFor(
  agent: Agent,
  name: string,
  type: 'EXPENSE' | 'INCOME',
): Promise<string> {
  const response = await agent.get('/api/categories')
  const categories = response.body.data.categories as CategoryBody[]
  const category = categories.find((item) => item.name === name && item.type === type)

  if (!category) {
    throw new Error(`Expected the ${type} category ${name}.`)
  }

  return category.id
}

function expenseInput(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Office coffee machine',
    description: 'Team coffee',
    notes: null,
    tags: [],
    amount: 5000,
    type: 'EXPENSE',
    date: '2026-12-09',
    ...overrides,
  }
}

async function createExpense(
  agent: Agent,
  categoryId: string,
  overrides: Record<string, unknown> = {},
): Promise<{ status: number; warnings: WarningBody[] }> {
  const response = await agent.post('/api/records').send(expenseInput({ categoryId, ...overrides }))

  return { status: response.status, warnings: response.body.data?.warnings ?? [] }
}

describe.skipIf(!hasTestDatabase)('record warnings', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
    vi.mocked(completeWithProviders).mockReset()
  })

  it('warns when an expense is more than 3 times the category average', async () => {
    const ada = await signedInAgent()
    const food = await categoryFor(ada, 'Food', 'EXPENSE')

    await createExpense(ada, food, { amount: 1000, title: 'Lunch', description: null })
    await createExpense(ada, food, { amount: 1000, title: 'Lunch', description: null })

    // The new 5000 expense is above 3 x 1000; the 2000 one is not.
    const big = await createExpense(ada, food, { title: 'Fancy dinner', description: null })
    expect(big.status).toBe(201)
    expect(big.warnings).toEqual([
      {
        type: 'UNUSUAL_SPENDING',
        message: expect.stringContaining('more than 3 times your usual spending in Food'),
      },
    ])

    const small = await createExpense(ada, food, {
      title: 'Fancy dinner',
      description: null,
      amount: 2000,
    })
    expect(small.status).toBe(201)
    expect(small.warnings).toEqual([])
  })

  it('does not warn without prior spending in the category or for income', async () => {
    const ada = await signedInAgent()
    const food = await categoryFor(ada, 'Food', 'EXPENSE')
    const transport = await categoryFor(ada, 'Transport', 'EXPENSE')
    const salary = await categoryFor(ada, 'Salary', 'INCOME')

    const first = await createExpense(ada, food, { amount: 100000 })
    expect(first.warnings).toEqual([])

    // A record in another category does not raise this category's average.
    const otherCategory = await createExpense(ada, transport, {
      amount: 100000,
      title: 'Flight ticket',
    })
    expect(otherCategory.warnings).toEqual([])

    const income = await createExpense(ada, salary, {
      type: 'INCOME',
      amount: 100000,
      title: 'Salary',
    })
    expect(income.warnings).toEqual([])
  })

  it('does not count trashed records or other users toward the average', async () => {
    const ada = await signedInAgent()
    const grace = await signedInAgent('grace@example.com')
    const food = await categoryFor(ada, 'Food', 'EXPENSE')
    const graceFood = await categoryFor(grace, 'Food', 'EXPENSE')

    const created = await createExpense(ada, food, { amount: 100000 })
    const recordId = ((await ada.get('/api/records')).body.data.records as Array<{ id: string }>)[0]
      ?.id
    expect(recordId).toBeDefined()
    await ada.delete(`/api/records/${recordId as string}`)
    expect(created.status).toBe(201)

    await createExpense(grace, graceFood, { amount: 100000, title: 'Grace lunch' })

    const adaNext = await createExpense(ada, food, { amount: 100000, title: 'Second try' })
    expect(adaNext.warnings).toEqual([])

    const graceAverage = await createExpense(grace, graceFood, {
      amount: 400000,
      title: 'Grace big buy',
    })
    expect(graceAverage.warnings).toEqual([
      {
        type: 'UNUSUAL_SPENDING',
        message: expect.any(String),
      },
    ])
  })

  it('warns about a duplicate and uses the AI text when it confirms', async () => {
    const ada = await signedInAgent()
    const food = await categoryFor(ada, 'Food', 'EXPENSE')
    await createExpense(ada, food, { amount: 5000 })

    vi.mocked(completeWithProviders).mockResolvedValue({
      provider: 'gemini',
      content: JSON.stringify({
        duplicate: true,
        message: 'Looks like the same receipt added twice.',
      }),
    })

    const again = await createExpense(ada, food)

    expect(again.status).toBe(201)
    expect(again.warnings).toEqual([
      { type: 'DUPLICATE', message: 'Looks like the same receipt added twice.' },
    ])

    const prompt = JSON.stringify(vi.mocked(completeWithProviders).mock.calls[0]?.[0])
    expect(prompt).toContain('Office coffee machine')
    expect(prompt).toContain('$50.00')
    expect(prompt).toContain('2026-12-09')
    expect(prompt).not.toContain('Ada Lovelace')
    expect(prompt).not.toContain('ada@example.com')
  })

  it('stays quiet when the AI says the descriptions are too different', async () => {
    const ada = await signedInAgent()
    const food = await categoryFor(ada, 'Food', 'EXPENSE')
    await createExpense(ada, food, { amount: 5000 })

    vi.mocked(completeWithProviders).mockResolvedValue({
      provider: 'gemini',
      content: JSON.stringify({ duplicate: false }),
    })

    const again = await createExpense(ada, food)

    expect(again.status).toBe(201)
    expect(again.warnings).toEqual([])
  })

  it('still warns with the rule-based text when every provider fails', async () => {
    const ada = await signedInAgent()
    const food = await categoryFor(ada, 'Food', 'EXPENSE')
    await createExpense(ada, food, { amount: 5000 })
    vi.mocked(completeWithProviders).mockRejectedValue(new Error('All providers down'))

    const again = await createExpense(ada, food)

    expect(again.status).toBe(201)
    expect(again.warnings).toEqual([
      {
        type: 'DUPLICATE',
        message:
          'You may have already added this record: "Office coffee machine" for $50.00 on 2026-12-09.',
      },
    ])
  })

  it('keeps the rule-based duplicate warning when AI is turned off', async () => {
    const ada = await signedInAgent()
    const food = await categoryFor(ada, 'Food', 'EXPENSE')
    await createExpense(ada, food, { amount: 5000 })
    await ada.patch('/api/auth/settings').send({ aiEnabled: false })

    const again = await createExpense(ada, food)

    expect(again.status).toBe(201)
    expect(again.warnings).toEqual([
      { type: 'DUPLICATE', message: expect.stringContaining('You may have already added') },
    ])
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('keeps the rule-based duplicate warning when the daily limit was reached', async () => {
    const ada = await signedInAgent()
    const food = await categoryFor(ada, 'Food', 'EXPENSE')
    await createExpense(ada, food, { amount: 5000 })

    const user = await prisma.user.findUnique({ where: { email: 'ada@example.com' } })
    if (!user) {
      throw new Error('Expected the seeded user.')
    }

    await prisma.aiUsage.create({
      data: {
        userId: user.id,
        day: parseDateOnly(todayDateOnly()),
        count: config.aiDailyRequestLimit,
      },
    })

    const again = await createExpense(ada, food)

    expect(again.status).toBe(201)
    expect(again.warnings).toEqual([
      { type: 'DUPLICATE', message: expect.stringContaining('You may have already added') },
    ])
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('does not warn when the amount, date, or title differs', async () => {
    const ada = await signedInAgent()
    const food = await categoryFor(ada, 'Food', 'EXPENSE')
    await createExpense(ada, food, { amount: 5000 })

    const otherAmount = await createExpense(ada, food, { amount: 6000 })
    expect(otherAmount.warnings).toEqual([])

    const otherDate = await createExpense(ada, food, { date: '2026-12-10' })
    expect(otherDate.warnings).toEqual([])

    const otherTitle = await createExpense(ada, food, { title: 'Office coffee beans' })
    expect(otherTitle.warnings).toEqual([])
  })

  it('ignores trashed records when looking for duplicates', async () => {
    const ada = await signedInAgent()
    const food = await categoryFor(ada, 'Food', 'EXPENSE')
    await createExpense(ada, food, { amount: 5000 })

    const records = (await ada.get('/api/records')).body.data.records as Array<{ id: string }>
    await ada.delete(`/api/records/${records[0]?.id as string}`)

    const again = await createExpense(ada, food)

    expect(again.warnings).toEqual([])
  })

  it('does not run the duplicate check for income records', async () => {
    const ada = await signedInAgent()
    const salary = await categoryFor(ada, 'Salary', 'INCOME')

    await ada
      .post('/api/records')
      .send(expenseInput({ categoryId: salary, type: 'INCOME', title: 'Salary', amount: 500000 }))
    const again = await ada
      .post('/api/records')
      .send(expenseInput({ categoryId: salary, type: 'INCOME', title: 'Salary', amount: 500000 }))

    expect(again.status).toBe(201)
    expect(again.body.data.warnings).toEqual([])
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('matches duplicate titles case-insensitively', async () => {
    const ada = await signedInAgent()
    const food = await categoryFor(ada, 'Food', 'EXPENSE')
    await createExpense(ada, food, { amount: 5000, title: 'office coffee machine' })

    const again = await createExpense(ada, food)

    expect(again.status).toBe(201)
    expect(again.warnings).toEqual([
      { type: 'DUPLICATE', message: expect.stringContaining('You may have already added') },
    ])
  })
})
