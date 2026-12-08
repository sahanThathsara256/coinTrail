import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app.js'
import { hasTestDatabase, resetDatabase } from '../../test/db.js'
import { clearMailbox, latestVerificationToken } from '../../test/mailbox.js'
import { purgeExpiredRecords } from './records.service.js'

const app = createApp()
const password = 'analytical-engine'

type Agent = ReturnType<typeof request.agent>

interface CategoryBody {
  id: string
  name: string
  type: 'EXPENSE' | 'INCOME'
  isPredefined: boolean
}

interface RecordBody {
  id: string
  title: string
  amount: number
  type: 'EXPENSE' | 'INCOME'
  date: string
  tags: string[]
  category: CategoryBody
  deletedAt: string | null
}

async function signedInAgent(email = 'ada@example.com'): Promise<Agent> {
  const agent = request.agent(app)

  await agent.post('/api/auth/sign-up').send({ name: 'Ada Lovelace', email, password })
  const token = await latestVerificationToken()
  await agent.post('/api/auth/verify-email').send({ token })
  await agent.post('/api/auth/sign-in').send({ email, password })

  return agent
}

async function listCategories(agent: Agent): Promise<CategoryBody[]> {
  const response = await agent.get('/api/categories')
  expect(response.status).toBe(200)
  return response.body.data.categories as CategoryBody[]
}

function categoryNamed(
  categories: CategoryBody[],
  name: string,
  type: CategoryBody['type'],
): CategoryBody {
  const category = categories.find((item) => item.name === name && item.type === type)

  if (!category) {
    throw new Error(`Expected the ${type} category ${name}.`)
  }

  return category
}

function recordInput(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Coffee',
    description: 'Morning coffee',
    notes: 'Campus cafe',
    tags: ['coffee'],
    amount: 350,
    type: 'EXPENSE',
    date: '2026-12-08',
    ...overrides,
  }
}

describe.skipIf(!hasTestDatabase)('records API', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
  })

  it('creates the predefined categories once per user', async () => {
    const ada = await signedInAgent()
    const first = await listCategories(ada)
    const second = await listCategories(ada)

    expect(first).toHaveLength(15)
    expect(first.every((category) => category.isPredefined)).toBe(true)
    expect(categoryNamed(first, 'Food', 'EXPENSE')).toBeDefined()
    expect(categoryNamed(first, 'Salary', 'INCOME')).toBeDefined()
    expect(second.map((category) => category.id).sort()).toEqual(
      first.map((category) => category.id).sort(),
    )

    const grace = await signedInAgent('grace@example.com')
    const graceCategories = await listCategories(grace)

    expect(graceCategories).toHaveLength(15)
    expect(graceCategories.map((category) => category.id)).not.toContain(
      categoryNamed(first, 'Food', 'EXPENSE').id,
    )
  })

  it('creates a record and scopes the list to its owner', async () => {
    const ada = await signedInAgent()
    const food = categoryNamed(await listCategories(ada), 'Food', 'EXPENSE')

    const created = await ada.post('/api/records').send(recordInput({ categoryId: food.id }))

    expect(created.status).toBe(201)
    const record = created.body.data.record as RecordBody
    expect(record).toMatchObject({
      title: 'Coffee',
      amount: 350,
      type: 'EXPENSE',
      date: '2026-12-08',
      tags: ['coffee'],
      deletedAt: null,
    })
    expect(record.category).toMatchObject({ id: food.id, name: 'Food' })

    const list = await ada.get('/api/records')
    expect(list.status).toBe(200)
    expect(list.body.data.records).toHaveLength(1)

    const grace = await signedInAgent('grace@example.com')
    const graceList = await grace.get('/api/records')
    expect(graceList.body.data.records).toHaveLength(0)
  })

  it('filters records by search, type, date, and tag', async () => {
    const ada = await signedInAgent()
    const categories = await listCategories(ada)
    const food = categoryNamed(categories, 'Food', 'EXPENSE')
    const salary = categoryNamed(categories, 'Salary', 'INCOME')

    await ada.post('/api/records').send(recordInput({ categoryId: food.id }))
    await ada.post('/api/records').send(
      recordInput({
        title: 'Monthly salary',
        description: null,
        notes: null,
        tags: [],
        amount: 500_000,
        type: 'INCOME',
        date: '2026-11-01',
        categoryId: salary.id,
      }),
    )

    const search = await ada.get('/api/records').query({ search: 'coffee' })
    expect(search.body.data.records).toHaveLength(1)

    const income = await ada.get('/api/records').query({ type: 'INCOME' })
    expect(income.body.data.records).toHaveLength(1)
    expect(income.body.data.records[0].title).toBe('Monthly salary')

    const december = await ada.get('/api/records').query({ from: '2026-12-01', to: '2026-12-31' })
    expect(december.body.data.records).toHaveLength(1)
    expect(december.body.data.records[0].title).toBe('Coffee')

    const tagged = await ada.get('/api/records').query({ tag: 'coffee' })
    expect(tagged.body.data.records).toHaveLength(1)
  })

  it('updates a record and rejects a category of the wrong type', async () => {
    const ada = await signedInAgent()
    const categories = await listCategories(ada)
    const food = categoryNamed(categories, 'Food', 'EXPENSE')
    const transport = categoryNamed(categories, 'Transport', 'EXPENSE')
    const salary = categoryNamed(categories, 'Salary', 'INCOME')

    const created = await ada.post('/api/records').send(recordInput({ categoryId: food.id }))
    const recordId = (created.body.data.record as RecordBody).id

    const updated = await ada
      .patch(`/api/records/${recordId}`)
      .send(recordInput({ title: 'Bus pass', amount: 1200, categoryId: transport.id }))

    expect(updated.status).toBe(200)
    expect(updated.body.data.record).toMatchObject({
      title: 'Bus pass',
      amount: 1200,
      category: { name: 'Transport' },
    })

    const wrongType = await ada
      .patch(`/api/records/${recordId}`)
      .send(recordInput({ type: 'INCOME', categoryId: salary.id }))
    expect(wrongType.status).toBe(200)

    const mismatched = await ada
      .patch(`/api/records/${recordId}`)
      .send(recordInput({ type: 'EXPENSE', categoryId: salary.id }))
    expect(mismatched.status).toBe(400)
    expect(mismatched.body.error.code).toBe('INVALID_CATEGORY')
  })

  it('moves a record to the trash and restores it', async () => {
    const ada = await signedInAgent()
    const food = categoryNamed(await listCategories(ada), 'Food', 'EXPENSE')
    const created = await ada.post('/api/records').send(recordInput({ categoryId: food.id }))
    const recordId = (created.body.data.record as RecordBody).id

    const deleted = await ada.delete(`/api/records/${recordId}`)
    expect(deleted.status).toBe(200)

    const active = await ada.get('/api/records')
    expect(active.body.data.records).toHaveLength(0)

    const trashed = await ada.get('/api/records').query({ trashed: 'true' })
    expect(trashed.body.data.records).toHaveLength(1)
    expect(trashed.body.data.records[0].deletedAt).toEqual(expect.any(String))

    const restored = await ada.post(`/api/records/${recordId}/restore`)
    expect(restored.status).toBe(200)
    expect(restored.body.data.record.deletedAt).toBeNull()

    const activeAgain = await ada.get('/api/records')
    expect(activeAgain.body.data.records).toHaveLength(1)
  })

  it("does not let a user use another user's category or record", async () => {
    const ada = await signedInAgent()
    const food = categoryNamed(await listCategories(ada), 'Food', 'EXPENSE')
    const created = await ada.post('/api/records').send(recordInput({ categoryId: food.id }))
    const recordId = (created.body.data.record as RecordBody).id

    const grace = await signedInAgent('grace@example.com')
    await listCategories(grace)

    const foreignCategory = await grace
      .post('/api/records')
      .send(recordInput({ categoryId: food.id }))
    expect(foreignCategory.status).toBe(400)
    expect(foreignCategory.body.error.code).toBe('INVALID_CATEGORY')

    const foreignUpdate = await grace
      .patch(`/api/records/${recordId}`)
      .send(recordInput({ categoryId: food.id }))
    expect(foreignUpdate.status).toBe(404)

    const foreignDelete = await grace.delete(`/api/records/${recordId}`)
    expect(foreignDelete.status).toBe(404)
  })

  it('requires a session', async () => {
    const list = await request(app).get('/api/records')
    expect(list.status).toBe(401)

    const create = await request(app).post('/api/records').send(recordInput())
    expect(create.status).toBe(401)

    const categories = await request(app).get('/api/categories')
    expect(categories.status).toBe(401)
  })

  it('validates record input', async () => {
    const ada = await signedInAgent()
    const food = categoryNamed(await listCategories(ada), 'Food', 'EXPENSE')

    const response = await ada.post('/api/records').send(
      recordInput({
        title: '',
        amount: -5,
        date: 'not-a-date',
        categoryId: food.id,
      }),
    )

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'title' }),
        expect.objectContaining({ path: 'amount' }),
        expect.objectContaining({ path: 'date' }),
      ]),
    )
  })

  it('removes records after 30 days in the trash', async () => {
    const ada = await signedInAgent()
    const food = categoryNamed(await listCategories(ada), 'Food', 'EXPENSE')
    const created = await ada.post('/api/records').send(recordInput({ categoryId: food.id }))
    const recordId = (created.body.data.record as RecordBody).id

    await ada.delete(`/api/records/${recordId}`)

    const now = new Date()
    const day = 24 * 60 * 60 * 1000

    expect(await purgeExpiredRecords(new Date(now.getTime() + 29 * day))).toBe(0)
    expect(
      (await ada.get('/api/records').query({ trashed: 'true' })).body.data.records,
    ).toHaveLength(1)

    expect(await purgeExpiredRecords(new Date(now.getTime() + 31 * day))).toBe(1)
    expect(
      (await ada.get('/api/records').query({ trashed: 'true' })).body.data.records,
    ).toHaveLength(0)
  })
})
