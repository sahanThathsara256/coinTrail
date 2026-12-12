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
const draft = (agent: Agent, body: Record<string, unknown>) =>
  agent.post('/api/ai/draft').send(body)

async function signedInAgent(email = 'ada@example.com'): Promise<Agent> {
  const agent = request.agent(app)

  await agent.post('/api/auth/sign-up').send({ name: 'Ada Lovelace', email, password })
  const token = await latestVerificationToken()
  await agent.post('/api/auth/verify-email').send({ token })
  await agent.post('/api/auth/sign-in').send({ email, password })

  return agent
}

async function expenseCategoryId(agent: Agent, name = 'Food'): Promise<string> {
  const response = await agent.get('/api/categories')
  const categories = response.body.data.categories as Array<{
    id: string
    name: string
    type: string
  }>
  const category = categories.find((item) => item.name === name && item.type === 'EXPENSE')

  if (!category) {
    throw new Error(`Expected the predefined ${name} category.`)
  }

  return category.id
}

const answer = (content: string) => ({ provider: 'gemini', content })

describe.skipIf(!hasTestDatabase)('natural language draft API', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
    vi.mocked(completeWithProviders).mockReset()
  })

  it('requires a session', async () => {
    const response = await request(app).post('/api/ai/draft').send({ sentence: 'Coffee 350' })

    expect(response.status).toBe(401)
  })

  it('validates the input', async () => {
    const ada = await signedInAgent()

    const response = await draft(ada, { sentence: '   ' })

    expect(response.status).toBe(400)
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('drafts a record from a sentence and matches a category', async () => {
    const ada = await signedInAgent()
    const foodId = await expenseCategoryId(ada)
    vi.mocked(completeWithProviders).mockResolvedValue(
      answer(
        JSON.stringify({
          title: 'Coffee',
          amountText: '350',
          type: 'EXPENSE',
          date: '2026-12-12',
          category: 'food',
        }),
      ),
    )

    const response = await draft(ada, { sentence: 'Coffee 350 yesterday' })

    expect(response.status).toBe(200)
    expect(response.body.data.draft).toEqual({
      title: 'Coffee',
      amount: 35000,
      type: 'EXPENSE',
      date: '2026-12-12',
      categoryId: foodId,
      categoryName: 'Food',
    })
  })

  it('converts decimal and comma amounts to minor units', async () => {
    const ada = await signedInAgent()
    vi.mocked(completeWithProviders)
      .mockResolvedValueOnce(
        answer(
          JSON.stringify({
            title: 'Bus fare',
            amountText: '12.50',
            type: 'EXPENSE',
            date: '2026-12-12',
            category: 'Transport',
          }),
        ),
      )
      .mockResolvedValueOnce(
        answer(
          JSON.stringify({
            title: 'Snack',
            amountText: '7,25',
            type: 'EXPENSE',
            date: '2026-12-12',
            category: 'Food',
          }),
        ),
      )

    const first = await draft(ada, { sentence: 'Bus 12.50' })
    expect(first.status).toBe(200)
    expect(first.body.data.draft.amount).toBe(1250)

    const second = await draft(ada, { sentence: 'Snack 7,25' })
    expect(second.status).toBe(200)
    expect(second.body.data.draft.amount).toBe(725)
  })

  it('returns a draft without a category when the AI names an unknown one', async () => {
    const ada = await signedInAgent()
    vi.mocked(completeWithProviders).mockResolvedValue(
      answer(
        JSON.stringify({
          title: 'Spaceship fuel',
          amountText: '5000',
          type: 'EXPENSE',
          date: '2026-12-12',
          category: 'Rockets',
        }),
      ),
    )

    const response = await draft(ada, { sentence: 'Spaceship fuel 5000' })

    expect(response.status).toBe(200)
    expect(response.body.data.draft).toMatchObject({
      title: 'Spaceship fuel',
      categoryId: null,
      categoryName: null,
    })
  })

  it('refuses to draft when AI is turned off', async () => {
    const ada = await signedInAgent()
    await ada.patch('/api/auth/settings').send({ aiEnabled: false })

    const response = await draft(ada, { sentence: 'Coffee 350' })

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('AI_DISABLED')
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('returns the busy message when every provider fails', async () => {
    const ada = await signedInAgent()
    vi.mocked(completeWithProviders).mockRejectedValue(new Error('All providers down'))

    const response = await draft(ada, { sentence: 'Coffee 350' })

    expect(response.status).toBe(503)
    expect(response.body.error).toMatchObject({
      code: 'AI_BUSY',
      message: 'AI is busy, try again later.',
    })
  })

  it('returns the busy message when the answer is not a usable record', async () => {
    const ada = await signedInAgent()

    vi.mocked(completeWithProviders).mockResolvedValue(answer('I did not understand that.'))
    const unparseable = await draft(ada, { sentence: 'Coffee 350' })
    expect(unparseable.status).toBe(503)
    expect(unparseable.body.error.code).toBe('AI_BUSY')

    vi.mocked(completeWithProviders).mockResolvedValue(
      answer(
        JSON.stringify({
          title: 'Coffee',
          amountText: 'lots',
          type: 'EXPENSE',
          date: '2026-12-12',
          category: 'Food',
        }),
      ),
    )
    const unusableAmount = await draft(ada, { sentence: 'Coffee lots' })
    expect(unusableAmount.status).toBe(503)

    vi.mocked(completeWithProviders).mockResolvedValue(
      answer(
        JSON.stringify({
          title: 'Coffee',
          amountText: '350',
          type: 'EXPENSE',
          date: '2026-02-30',
          category: 'Food',
        }),
      ),
    )
    const impossibleDate = await draft(ada, { sentence: 'Coffee 350 on the 30th of February' })
    expect(impossibleDate.status).toBe(503)
  })

  it('refuses over the daily limit', async () => {
    const ada = await signedInAgent()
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

    const response = await draft(ada, { sentence: 'Coffee 350' })

    expect(response.status).toBe(429)
    expect(response.body.error.code).toBe('AI_LIMIT_REACHED')
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('never sends the user’s name or email to the provider', async () => {
    const ada = await signedInAgent()
    vi.mocked(completeWithProviders).mockResolvedValue(
      answer(
        JSON.stringify({
          title: 'Coffee',
          amountText: '350',
          type: 'EXPENSE',
          date: '2026-12-12',
          category: 'Food',
        }),
      ),
    )

    await draft(ada, { sentence: 'Coffee 350 yesterday' })

    const prompt = JSON.stringify(vi.mocked(completeWithProviders).mock.calls[0]?.[0])
    expect(prompt).toContain('Coffee 350 yesterday')
    expect(prompt).toContain('Food')
    expect(prompt).not.toContain('Ada Lovelace')
    expect(prompt).not.toContain('ada@example.com')
  })
})
