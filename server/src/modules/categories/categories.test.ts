import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app.js'
import { hasTestDatabase, resetDatabase } from '../../test/db.js'
import { clearMailbox, latestVerificationToken } from '../../test/mailbox.js'

const app = createApp()

type Agent = ReturnType<typeof request.agent>

const password = 'analytical-engine'

async function signedInAgent(email: string): Promise<Agent> {
  const agent = request.agent(app)

  await agent.post('/api/auth/sign-up').send({ name: 'Ada Lovelace', email, password })
  const token = await latestVerificationToken()
  await agent.post('/api/auth/verify-email').send({ token })
  await agent.post('/api/auth/sign-in').send({ email, password })

  return agent
}

interface CategoryBody {
  id: string
  name: string
  type: 'EXPENSE' | 'INCOME'
  isPredefined: boolean
}

async function listCategories(agent: Agent): Promise<CategoryBody[]> {
  const response = await agent.get('/api/categories')
  expect(response.status).toBe(200)
  return response.body.data.categories as CategoryBody[]
}

describe.skipIf(!hasTestDatabase)('categories API', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
  })

  it('lists the predefined categories and creates custom ones', async () => {
    const ada = await signedInAgent('ada@example.com')
    const categories = await listCategories(ada)

    expect(categories).toHaveLength(15)
    expect(categories.filter((category) => category.isPredefined)).toHaveLength(15)
    expect(categories.some((category) => category.name === 'Food')).toBe(true)
    expect(categories.some((category) => category.name === 'Salary')).toBe(true)

    const created = await ada.post('/api/categories').send({ name: 'Coffee', type: 'EXPENSE' })

    expect(created.status).toBe(201)
    expect(created.body.data.category).toMatchObject({
      name: 'Coffee',
      type: 'EXPENSE',
      isPredefined: false,
    })

    const sameNameOtherType = await ada
      .post('/api/categories')
      .send({ name: 'Coffee', type: 'INCOME' })
    expect(sameNameOtherType.status).toBe(201)

    const next = await listCategories(ada)
    expect(next).toHaveLength(17)
  })

  it('rejects duplicate names for the same type', async () => {
    const ada = await signedInAgent('ada@example.com')

    const duplicatePredefined = await ada
      .post('/api/categories')
      .send({ name: 'Food', type: 'EXPENSE' })
    expect(duplicatePredefined.status).toBe(409)
    expect(duplicatePredefined.body.error.code).toBe('CATEGORY_EXISTS')

    await ada.post('/api/categories').send({ name: 'Coffee', type: 'EXPENSE' })
    const duplicateCustom = await ada
      .post('/api/categories')
      .send({ name: 'Coffee', type: 'EXPENSE' })
    expect(duplicateCustom.status).toBe(409)

    const blank = await ada.post('/api/categories').send({ name: '   ', type: 'EXPENSE' })
    expect(blank.status).toBe(400)
  })

  it('renames only custom categories', async () => {
    const ada = await signedInAgent('ada@example.com')
    const created = await ada.post('/api/categories').send({ name: 'Coffee', type: 'EXPENSE' })
    const id = created.body.data.category.id as string

    const renamed = await ada.patch(`/api/categories/${id}`).send({ name: 'Café' })
    expect(renamed.status).toBe(200)
    expect(renamed.body.data.category.name).toBe('Café')

    const categories = await listCategories(ada)
    const predefined = categories.find((category) => category.name === 'Food')

    if (!predefined) {
      throw new Error('Expected the predefined Food category.')
    }

    const predefinedUpdate = await ada
      .patch(`/api/categories/${predefined.id}`)
      .send({ name: 'Meals' })
    expect(predefinedUpdate.status).toBe(403)
    expect(predefinedUpdate.body.error.code).toBe('PREDEFINED_CATEGORY')

    const predefinedDelete = await ada.delete(`/api/categories/${predefined.id}`)
    expect(predefinedDelete.status).toBe(403)
  })

  it('deletes a custom category that is not in use', async () => {
    const ada = await signedInAgent('ada@example.com')
    const created = await ada.post('/api/categories').send({ name: 'Coffee', type: 'EXPENSE' })
    const id = created.body.data.category.id as string

    const deleted = await ada.delete(`/api/categories/${id}`)
    expect(deleted.status).toBe(200)

    const categories = await listCategories(ada)
    expect(categories.some((category) => category.id === id)).toBe(false)
  })

  it('refuses to delete a category that records still use', async () => {
    const ada = await signedInAgent('ada@example.com')
    const created = await ada.post('/api/categories').send({ name: 'Coffee', type: 'EXPENSE' })
    const categoryId = created.body.data.category.id as string

    const record = await ada.post('/api/records').send({
      title: 'Latte',
      description: null,
      notes: null,
      tags: [],
      amount: 500,
      type: 'EXPENSE',
      date: '2026-12-08',
      categoryId,
    })
    expect(record.status).toBe(201)

    const deleted = await ada.delete(`/api/categories/${categoryId}`)
    expect(deleted.status).toBe(409)
    expect(deleted.body.error.code).toBe('CATEGORY_IN_USE')
  })

  it("does not allow another user to change someone else's category", async () => {
    const ada = await signedInAgent('ada@example.com')
    const created = await ada.post('/api/categories').send({ name: 'Coffee', type: 'EXPENSE' })
    const id = created.body.data.category.id as string

    const grace = await signedInAgent('grace@example.com')

    expect((await grace.patch(`/api/categories/${id}`).send({ name: 'Tea' })).status).toBe(404)
    expect((await grace.delete(`/api/categories/${id}`)).status).toBe(404)
  })

  it('requires a session', async () => {
    expect((await request(app).get('/api/categories')).status).toBe(401)
    expect(
      (await request(app).post('/api/categories').send({ name: 'Coffee', type: 'EXPENSE' })).status,
    ).toBe(401)
  })
})
