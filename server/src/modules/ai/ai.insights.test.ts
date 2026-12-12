import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app.js'
import { parseDateOnly, todayDateOnly } from '../../shared/date-only.js'
import { config } from '../../shared/config.js'
import { prisma } from '../../shared/prisma.js'
import { hasTestDatabase, resetDatabase } from '../../test/db.js'
import { clearMailbox, latestVerificationToken } from '../../test/mailbox.js'
import { completeWithProviders } from './ai.providers.js'

vi.mock('./ai.providers.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./ai.providers.js')>()),
  completeWithProviders: vi.fn(),
}))

const app = createApp()

type Agent = ReturnType<typeof request.agent>

const password = 'analytical-engine'
const insights = (agent: Agent, body: Record<string, unknown>) =>
  agent.post('/api/ai/insights').send(body)

async function signedInAgent(email = 'ada@example.com'): Promise<Agent> {
  const agent = request.agent(app)

  await agent.post('/api/auth/sign-up').send({ name: 'Ada Lovelace', email, password })
  const token = await latestVerificationToken()
  await agent.post('/api/auth/verify-email').send({ token })
  await agent.post('/api/auth/sign-in').send({ email, password })

  return agent
}

async function expenseCategoryId(agent: Agent): Promise<string> {
  const response = await agent.get('/api/categories')
  const categories = response.body.data.categories as Array<{
    id: string
    name: string
    type: string
  }>
  const food = categories.find(
    (category) => category.name === 'Food' && category.type === 'EXPENSE',
  )

  if (!food) {
    throw new Error('Expected the predefined Food category.')
  }

  return food.id
}

async function createRecord(
  agent: Agent,
  input: {
    title: string
    amount: number
    type: 'EXPENSE' | 'INCOME'
    categoryId: string
    date: string
    tags?: string[]
  },
): Promise<void> {
  const response = await agent.post('/api/records').send({
    title: input.title,
    description: 'bought at the corner shop',
    notes: null,
    tags: input.tags ?? [],
    amount: input.amount,
    type: input.type,
    date: input.date,
    categoryId: input.categoryId,
  })

  expect(response.status).toBe(201)
}

const answer = (summary: string) => ({
  provider: 'gemini',
  content: JSON.stringify({ summary }),
})

function promptOf(callIndex = 0): string {
  const messages = vi.mocked(completeWithProviders).mock.calls[callIndex]?.[0]

  return JSON.stringify(messages)
}

describe.skipIf(!hasTestDatabase)('insights API', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
    vi.mocked(completeWithProviders).mockReset()
  })

  it('requires a session', async () => {
    const response = await request(app).post('/api/ai/insights').send({})

    expect(response.status).toBe(401)
  })

  it('validates the input', async () => {
    const ada = await signedInAgent()

    const response = await insights(ada, { from: '2026-12-01' })

    expect(response.status).toBe(400)
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('rejects a from date after the to date', async () => {
    const ada = await signedInAgent()

    const response = await insights(ada, { from: '2026-12-31', to: '2026-12-01' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_INSIGHTS_RANGE')
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('summarizes the chosen period from aggregates', async () => {
    const ada = await signedInAgent()
    const food = await expenseCategoryId(ada)
    await createRecord(ada, {
      title: 'Lunch',
      amount: 1250,
      type: 'EXPENSE',
      categoryId: food,
      date: '2026-12-04',
    })
    vi.mocked(completeWithProviders).mockResolvedValue(answer('You spent $12.50 on Food.'))

    const response = await insights(ada, { from: '2026-12-01', to: '2026-12-31' })

    expect(response.status).toBe(200)
    expect(response.body.data.insight).toEqual({
      summary: 'You spent $12.50 on Food.',
      period: { from: '2026-12-01', to: '2026-12-31' },
    })

    const prompt = promptOf()
    expect(prompt).toContain('Food')
    expect(prompt).toContain('$12.50')
    expect(prompt).toContain('2026-12-04')
  })

  it('covers all records when no dates are sent', async () => {
    const ada = await signedInAgent()
    const food = await expenseCategoryId(ada)
    await createRecord(ada, {
      title: 'Lunch',
      amount: 1250,
      type: 'EXPENSE',
      categoryId: food,
      date: '2026-12-04',
    })
    vi.mocked(completeWithProviders).mockResolvedValue(answer('You spent $12.50.'))

    const response = await insights(ada, {})

    expect(response.status).toBe(200)
    expect(response.body.data.insight.period).toEqual({ from: null, to: null })
  })

  it('never sends titles, tags, descriptions, or the user identity', async () => {
    const ada = await signedInAgent()
    const food = await expenseCategoryId(ada)
    await createRecord(ada, {
      title: 'Lunch',
      amount: 1250,
      type: 'EXPENSE',
      categoryId: food,
      date: '2026-12-04',
      tags: ['weekly'],
    })
    vi.mocked(completeWithProviders).mockResolvedValue(answer('You spent $12.50 on Food.'))

    await insights(ada, { from: '2026-12-01', to: '2026-12-31' })

    const prompt = promptOf()
    expect(prompt).not.toContain('Lunch')
    expect(prompt).not.toContain('weekly')
    expect(prompt).not.toContain('bought at the corner shop')
    expect(prompt).not.toContain('Ada Lovelace')
    expect(prompt).not.toContain('ada@example.com')
  })

  it('uses monthly trend buckets for long periods', async () => {
    const ada = await signedInAgent()
    const food = await expenseCategoryId(ada)
    await createRecord(ada, {
      title: 'Lunch',
      amount: 1250,
      type: 'EXPENSE',
      categoryId: food,
      date: '2026-01-15',
    })
    await createRecord(ada, {
      title: 'Dinner',
      amount: 2000,
      type: 'EXPENSE',
      categoryId: food,
      date: '2026-06-20',
    })
    vi.mocked(completeWithProviders).mockResolvedValue(answer('You spent across the year.'))

    const response = await insights(ada, { from: '2026-01-01', to: '2026-12-31' })

    expect(response.status).toBe(200)

    const messages = vi.mocked(completeWithProviders).mock.calls[0]?.[0]
    const userMessage = messages?.[1]?.content ?? ''
    const data = JSON.parse(userMessage.replace('Summarize this data: ', '')) as {
      trend: Array<{ date: string }>
    }

    expect(data.trend.map((entry) => entry.date)).toEqual(['2026-01', '2026-06'])
  })

  it('refuses when the period has no records and consumes no request', async () => {
    const ada = await signedInAgent()
    const food = await expenseCategoryId(ada)
    await createRecord(ada, {
      title: 'Lunch',
      amount: 1250,
      type: 'EXPENSE',
      categoryId: food,
      date: '2026-12-04',
    })

    const emptyPeriod = await insights(ada, { from: '2030-01-01', to: '2030-01-31' })
    expect(emptyPeriod.status).toBe(400)
    expect(emptyPeriod.body.error.code).toBe('NO_RECORDS_IN_PERIOD')
    expect(completeWithProviders).not.toHaveBeenCalled()

    const nobody = await signedInAgent('grace@example.com')
    const noRecords = await insights(nobody, {})
    expect(noRecords.status).toBe(400)
    expect(noRecords.body.error.code).toBe('NO_RECORDS_IN_PERIOD')

    const user = await prisma.user.findUnique({ where: { email: 'ada@example.com' } })
    if (!user) {
      throw new Error('Expected the seeded user.')
    }
    const usage = await prisma.aiUsage.findMany({ where: { userId: user.id } })
    expect(usage).toHaveLength(0)
  })

  it('refuses when AI is turned off', async () => {
    const ada = await signedInAgent()
    await ada.patch('/api/auth/settings').send({ aiEnabled: false })

    const response = await insights(ada, {})

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('AI_DISABLED')
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('refuses when chat and insights are turned off', async () => {
    const ada = await signedInAgent()
    await ada.patch('/api/auth/settings').send({ chatInsightsEnabled: false })

    const response = await insights(ada, {})

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('AI_DISABLED')
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('refuses over the daily limit', async () => {
    const ada = await signedInAgent()
    const food = await expenseCategoryId(ada)
    await createRecord(ada, {
      title: 'Lunch',
      amount: 1250,
      type: 'EXPENSE',
      categoryId: food,
      date: '2026-12-04',
    })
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

    const response = await insights(ada, { from: '2026-12-01', to: '2026-12-31' })

    expect(response.status).toBe(429)
    expect(response.body.error.code).toBe('AI_LIMIT_REACHED')
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('returns the busy message when every provider fails', async () => {
    const ada = await signedInAgent()
    const food = await expenseCategoryId(ada)
    await createRecord(ada, {
      title: 'Lunch',
      amount: 1250,
      type: 'EXPENSE',
      categoryId: food,
      date: '2026-12-04',
    })
    vi.mocked(completeWithProviders).mockRejectedValue(new Error('All providers down'))

    const response = await insights(ada, { from: '2026-12-01', to: '2026-12-31' })

    expect(response.status).toBe(503)
    expect(response.body.error).toMatchObject({
      code: 'AI_BUSY',
      message: 'AI is busy, try again later.',
    })
  })

  it('returns the busy message when the answer is not a usable summary', async () => {
    const ada = await signedInAgent()
    const food = await expenseCategoryId(ada)
    await createRecord(ada, {
      title: 'Lunch',
      amount: 1250,
      type: 'EXPENSE',
      categoryId: food,
      date: '2026-12-04',
    })

    vi.mocked(completeWithProviders).mockResolvedValue({
      provider: 'gemini',
      content: 'I did not understand that.',
    })
    const unparseable = await insights(ada, { from: '2026-12-01', to: '2026-12-31' })
    expect(unparseable.status).toBe(503)
    expect(unparseable.body.error.code).toBe('AI_BUSY')

    vi.mocked(completeWithProviders).mockResolvedValue(answer('   '))
    const empty = await insights(ada, { from: '2026-12-01', to: '2026-12-31' })
    expect(empty.status).toBe(503)
    expect(empty.body.error.code).toBe('AI_BUSY')
  })
})
