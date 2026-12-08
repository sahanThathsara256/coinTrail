import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app.js'
import { hasTestDatabase, resetDatabase } from '../../test/db.js'
import { clearMailbox, latestVerificationToken } from '../../test/mailbox.js'

const app = createApp()
const password = 'analytical-engine'

type Agent = ReturnType<typeof request.agent>

interface GoalBody {
  id: string
  name: string
  targetAmount: number
  savedAmount: number
  remaining: number
  percent: number
  targetDate: string | null
}

async function signedInAgent(email = 'ada@example.com'): Promise<Agent> {
  const agent = request.agent(app)

  await agent.post('/api/auth/sign-up').send({ name: 'Ada Lovelace', email, password })
  const token = await latestVerificationToken()
  await agent.post('/api/auth/verify-email').send({ token })
  await agent.post('/api/auth/sign-in').send({ email, password })

  return agent
}

function goalInput(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Laptop fund',
    targetAmount: 200_000,
    savedAmount: 50_000,
    targetDate: '2027-06-01',
    ...overrides,
  }
}

describe.skipIf(!hasTestDatabase)('goals API', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
  })

  it('creates, lists, updates, and deletes a goal with progress', async () => {
    const ada = await signedInAgent()

    const created = await ada.post('/api/goals').send(goalInput())

    expect(created.status).toBe(201)
    expect(created.body.data.goal).toMatchObject({
      name: 'Laptop fund',
      targetAmount: 200_000,
      savedAmount: 50_000,
      remaining: 150_000,
      percent: 25,
      targetDate: '2027-06-01',
    })

    const goal = created.body.data.goal as GoalBody
    const list = await ada.get('/api/goals')
    expect(list.status).toBe(200)
    expect(list.body.data.goals).toHaveLength(1)

    const updated = await ada.patch(`/api/goals/${goal.id}`).send(
      goalInput({
        name: 'New laptop',
        savedAmount: 200_000,
        targetDate: null,
      }),
    )

    expect(updated.status).toBe(200)
    expect(updated.body.data.goal).toMatchObject({
      name: 'New laptop',
      savedAmount: 200_000,
      remaining: 0,
      percent: 100,
      targetDate: null,
    })

    const deleted = await ada.delete(`/api/goals/${goal.id}`)
    expect(deleted.status).toBe(200)
    expect((await ada.get('/api/goals')).body.data.goals).toHaveLength(0)
  })

  it('defaults the saved amount to zero', async () => {
    const ada = await signedInAgent()

    const created = await ada.post('/api/goals').send({
      name: 'Emergency fund',
      targetAmount: 500_000,
    })

    expect(created.status).toBe(201)
    expect(created.body.data.goal).toMatchObject({
      savedAmount: 0,
      remaining: 500_000,
      percent: 0,
      targetDate: null,
    })
  })

  it("does not let a user read or change another user's goals", async () => {
    const ada = await signedInAgent()
    const created = await ada.post('/api/goals').send(goalInput())
    const goalId = (created.body.data.goal as GoalBody).id

    const grace = await signedInAgent('grace@example.com')
    expect((await grace.get('/api/goals')).body.data.goals).toHaveLength(0)

    const update = await grace.patch(`/api/goals/${goalId}`).send(goalInput())
    expect(update.status).toBe(404)
    expect(update.body.error.code).toBe('GOAL_NOT_FOUND')

    const remove = await grace.delete(`/api/goals/${goalId}`)
    expect(remove.status).toBe(404)
    expect(remove.body.error.code).toBe('GOAL_NOT_FOUND')

    expect((await ada.get('/api/goals')).body.data.goals).toHaveLength(1)
  })

  it('validates goal input', async () => {
    const ada = await signedInAgent()

    const response = await ada.post('/api/goals').send({
      name: '',
      targetAmount: 0,
      savedAmount: -1,
      targetDate: 'not-a-date',
    })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'name' }),
        expect.objectContaining({ path: 'targetAmount' }),
        expect.objectContaining({ path: 'savedAmount' }),
        expect.objectContaining({ path: 'targetDate' }),
      ]),
    )
  })

  it('requires a session', async () => {
    expect((await request(app).get('/api/goals')).status).toBe(401)
    expect((await request(app).post('/api/goals').send(goalInput())).status).toBe(401)
  })
})
