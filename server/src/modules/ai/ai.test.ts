import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app.js'
import { hasTestDatabase, resetDatabase } from '../../test/db.js'
import { clearMailbox, latestVerificationToken } from '../../test/mailbox.js'
import { completeWithProviders } from './ai.providers.js'

vi.mock('./ai.providers.js', () => ({
  completeWithProviders: vi.fn(),
}))

const app = createApp()

type Agent = ReturnType<typeof request.agent>

const password = 'analytical-engine'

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
    description: null,
    notes: null,
    tags: input.tags ?? [],
    amount: input.amount,
    type: input.type,
    date: input.date,
    categoryId: input.categoryId,
  })

  expect(response.status).toBe(201)
}

const answer = (text: string) => ({
  provider: 'gemini',
  content: JSON.stringify({ answer: text }),
})

const toolCall = (tool: string, args: Record<string, unknown> = {}) => ({
  provider: 'gemini',
  content: JSON.stringify({ tool, arguments: args }),
})

describe.skipIf(!hasTestDatabase)('chat API', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
    vi.mocked(completeWithProviders).mockReset()
  })

  it('requires a session', async () => {
    const response = await request(app)
      .post('/api/chat')
      .send({ question: 'Where did my money go?' })

    expect(response.status).toBe(401)
  })

  it('refuses to chat when AI or chat is turned off', async () => {
    const ada = await signedInAgent()
    await ada.patch('/api/auth/settings').send({ chatInsightsEnabled: false })

    const response = await ada.post('/api/chat').send({ question: 'Where did my money go?' })

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('AI_DISABLED')
    expect(completeWithProviders).not.toHaveBeenCalled()
  })

  it('answers spending questions with user-scoped tool data', async () => {
    const ada = await signedInAgent()
    const food = await expenseCategoryId(ada)
    await createRecord(ada, {
      title: 'Lunch',
      amount: 1250,
      type: 'EXPENSE',
      categoryId: food,
      date: '2026-12-04',
    })

    const grace = await signedInAgent('grace@example.com')
    const graceFood = await expenseCategoryId(grace)
    await createRecord(grace, {
      title: 'Grace lunch',
      amount: 99999,
      type: 'EXPENSE',
      categoryId: graceFood,
      date: '2026-12-04',
    })

    vi.mocked(completeWithProviders)
      .mockResolvedValueOnce(
        toolCall('spending_by_category', { from: '2026-12-01', to: '2026-12-31' }),
      )
      .mockResolvedValueOnce(answer('You spent $12.50 on Food in December 2026.'))

    const response = await ada.post('/api/chat').send({
      question: 'How much did I spend on food this month?',
      from: '2026-12-01',
      to: '2026-12-31',
    })

    expect(response.status).toBe(200)
    expect(response.body.data).toMatchObject({
      answer: 'You spent $12.50 on Food in December 2026.',
      toolsUsed: ['spending_by_category'],
      period: { from: '2026-12-01', to: '2026-12-31' },
    })

    const calls = vi.mocked(completeWithProviders).mock.calls
    const secondRound = JSON.stringify(calls[1]?.[0])

    expect(secondRound).toContain('Food')
    expect(secondRound).toContain('$12.50')
    expect(secondRound).not.toContain('$999.99')
    expect(secondRound).not.toContain('Grace lunch')
    expect(secondRound).not.toContain('ada@example.com')
    expect(secondRound).not.toContain('Ada Lovelace')
  })

  it('uses the top expenses and search tools', async () => {
    const ada = await signedInAgent()
    const food = await expenseCategoryId(ada)
    await createRecord(ada, {
      title: 'Rent',
      amount: 120000,
      type: 'EXPENSE',
      categoryId: food,
      date: '2026-12-01',
    })
    await createRecord(ada, {
      title: 'Coffee',
      amount: 450,
      type: 'EXPENSE',
      categoryId: food,
      date: '2026-12-03',
      tags: ['work'],
    })

    vi.mocked(completeWithProviders)
      .mockResolvedValueOnce(toolCall('top_expenses', { limit: 2 }))
      .mockResolvedValueOnce(toolCall('search_records', { text: 'coffee', limit: 5 }))
      .mockResolvedValueOnce(answer('Rent was your largest expense. Your coffee runs cost $4.50.'))

    const response = await ada.post('/api/chat').send({ question: 'What did I spend the most on?' })

    expect(response.status).toBe(200)
    expect(response.body.data.toolsUsed).toEqual(['top_expenses', 'search_records'])

    const calls = vi.mocked(completeWithProviders).mock.calls
    expect(JSON.stringify(calls[1]?.[0])).toContain('Rent')
    expect(JSON.stringify(calls[2]?.[0])).toContain('Coffee')
    expect(JSON.stringify(calls[2]?.[0])).toContain('$4.50')
  })

  it('returns the AI busy message when every provider fails', async () => {
    const ada = await signedInAgent()
    vi.mocked(completeWithProviders).mockRejectedValue(new Error('All providers down'))

    const response = await ada.post('/api/chat').send({ question: 'How much did I spend?' })

    expect(response.status).toBe(503)
    expect(response.body.error).toMatchObject({
      code: 'AI_BUSY',
      message: 'AI is busy, try again later.',
    })
  })

  it('rejects a partial period and unknown tool arguments safely', async () => {
    const ada = await signedInAgent()

    const partial = await ada
      .post('/api/chat')
      .send({ question: 'How much did I spend?', from: '2026-12-01' })
    expect(partial.status).toBe(400)

    vi.mocked(completeWithProviders)
      .mockResolvedValueOnce(toolCall('spending_by_category', { from: 'not-a-date' }))
      .mockResolvedValueOnce(answer('I could not read that period.'))

    const invalidArgs = await ada.post('/api/chat').send({ question: 'How much did I spend?' })

    expect(invalidArgs.status).toBe(200)
    expect(JSON.stringify(vi.mocked(completeWithProviders).mock.calls[1]?.[0])).toContain(
      'The tool could not run',
    )
  })
})
