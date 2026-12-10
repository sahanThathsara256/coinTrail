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
const categorize = (agent: Agent, body: Record<string, unknown>) =>
  agent.post('/api/ai/categorize').send(body)

async function signedInAgent(email = 'ada@example.com'): Promise<Agent> {
  const agent = request.agent(app)

  await agent.post('/api/auth/sign-up').send({ name: 'Ada Lovelace', email, password })
  const token = await latestVerificationToken()
  await agent.post('/api/auth/verify-email').send({ token })
  await agent.post('/api/auth/sign-in').send({ email, password })

  return agent
}

async function userIdByEmail(email: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { email } })

  if (!user) {
    throw new Error(`Expected the seeded user ${email}.`)
  }

  return user.id
}

const expenseInput = { title: 'Coffee with Sam', description: null, type: 'EXPENSE' }

describe.skipIf(!hasTestDatabase)('auto-categorize API', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
    vi.mocked(completeWithProviders).mockReset()
  })

  it('requires a session', async () => {
    const response = await request(app).post('/api/ai/categorize').send(expenseInput)

    expect(response.status).toBe(401)
  })

  it('validates the input', async () => {
    const ada = await signedInAgent()

    const response = await categorize(ada, { description: 'no title', type: 'EXPENSE' })

    expect(response.status).toBe(400)
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('returns an AI suggestion matched to the user’s own categories', async () => {
    const ada = await signedInAgent()
    vi.mocked(completeWithProviders).mockResolvedValue({
      provider: 'gemini',
      content: JSON.stringify({ category: 'food' }),
    })

    const response = await categorize(ada, expenseInput)

    expect(response.status).toBe(200)
    expect(response.body.data.suggestion).toMatchObject({
      categoryName: 'Food',
      source: 'AI',
    })

    const call = vi.mocked(completeWithProviders).mock.calls[0]?.[0]
    expect(JSON.stringify(call)).toContain('Coffee with Sam')
  })

  it('falls back to keyword rules when every provider fails', async () => {
    const ada = await signedInAgent()
    vi.mocked(completeWithProviders).mockRejectedValue(new Error('All providers down'))

    const response = await categorize(ada, expenseInput)

    expect(response.status).toBe(200)
    expect(response.body.data.suggestion).toMatchObject({
      categoryName: 'Food',
      source: 'KEYWORD',
    })
  })

  it('falls back when the AI names a category the user does not have', async () => {
    const ada = await signedInAgent()
    vi.mocked(completeWithProviders).mockResolvedValue({
      provider: 'gemini',
      content: JSON.stringify({ category: 'Spaceship fuel' }),
    })

    const response = await categorize(ada, expenseInput)

    expect(response.status).toBe(200)
    expect(response.body.data.suggestion).toMatchObject({
      categoryName: 'Food',
      source: 'KEYWORD',
    })
  })

  it('returns no suggestion when AI is turned off', async () => {
    const ada = await signedInAgent()
    await ada.patch('/api/auth/settings').send({ aiEnabled: false })

    const response = await categorize(ada, expenseInput)

    expect(response.status).toBe(200)
    expect(response.body.data.suggestion).toBeNull()
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('still suggests with the backup rules when the daily limit was reached', async () => {
    const ada = await signedInAgent()
    await prisma.aiUsage.create({
      data: {
        userId: await userIdByEmail('ada@example.com'),
        day: parseDateOnly(todayDateOnly()),
        count: config.aiDailyRequestLimit,
      },
    })

    const response = await categorize(ada, expenseInput)

    expect(response.status).toBe(200)
    expect(response.body.data.suggestion).toMatchObject({
      categoryName: 'Food',
      source: 'KEYWORD',
    })
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('suggests income categories for income records', async () => {
    const ada = await signedInAgent()
    vi.mocked(completeWithProviders).mockRejectedValue(new Error('All providers down'))

    const response = await categorize(ada, {
      title: 'December salary',
      description: null,
      type: 'INCOME',
    })

    expect(response.status).toBe(200)
    expect(response.body.data.suggestion).toMatchObject({
      categoryName: 'Salary',
      source: 'KEYWORD',
    })
  })

  it('never sends the user’s name or email to the provider', async () => {
    const ada = await signedInAgent()
    vi.mocked(completeWithProviders).mockResolvedValue({
      provider: 'gemini',
      content: JSON.stringify({ category: 'Food' }),
    })

    await categorize(ada, { ...expenseInput, description: 'Latte at the office cafe' })

    const prompt = JSON.stringify(vi.mocked(completeWithProviders).mock.calls[0]?.[0])
    expect(prompt).toContain('Latte at the office cafe')
    expect(prompt).not.toContain('Ada Lovelace')
    expect(prompt).not.toContain('ada@example.com')
  })

  it('returns no suggestion when no rule matches', async () => {
    const ada = await signedInAgent()
    vi.mocked(completeWithProviders).mockRejectedValue(new Error('All providers down'))

    const response = await categorize(ada, {
      title: 'Mystery item 42',
      description: null,
      type: 'EXPENSE',
    })

    expect(response.status).toBe(200)
    expect(response.body.data.suggestion).toBeNull()
  })
})
