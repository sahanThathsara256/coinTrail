import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app.js'
import { hasTestDatabase, resetDatabase } from '../../test/db.js'
import { clearMailbox, latestVerificationToken } from '../../test/mailbox.js'

const app = createApp()
const password = 'analytical-engine'

type Agent = ReturnType<typeof request.agent>

interface CategoryBody {
  id: string
  name: string
  type: 'EXPENSE' | 'INCOME'
  isPredefined: boolean
}

interface BudgetBody {
  id: string
  scope: 'OVERALL' | 'CATEGORY'
  category: CategoryBody | null
  amount: number
  spent: number
  remaining: number
  percent: number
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
    description: null,
    notes: null,
    tags: [],
    amount: 350,
    type: 'EXPENSE',
    date: '2026-12-08',
    ...overrides,
  }
}

function findBudget(budgets: BudgetBody[], scope: BudgetBody['scope']): BudgetBody {
  const budget = budgets.find((item) => item.scope === scope)

  if (!budget) {
    throw new Error(`Expected an ${scope} budget.`)
  }

  return budget
}

describe.skipIf(!hasTestDatabase)('budgets and alerts API', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
  })

  it('returns the current period and progress for overall and category budgets', async () => {
    const ada = await signedInAgent()
    const categories = await listCategories(ada)
    const food = categoryNamed(categories, 'Food', 'EXPENSE')
    const salary = categoryNamed(categories, 'Salary', 'INCOME')

    const empty = await ada.get('/api/budgets').query({ today: '2026-12-08' })

    expect(empty.status).toBe(200)
    expect(empty.body.data).toMatchObject({
      budgetPeriod: 'MONTHLY',
      period: { start: '2026-12-01', end: '2026-12-31' },
      budgets: [],
    })

    await ada.put('/api/budgets/overall').send({ amount: 100_000 })
    await ada.put(`/api/budgets/categories/${food.id}`).send({ amount: 50_000 })

    await ada
      .post('/api/records')
      .send(recordInput({ amount: 25_000, date: '2026-12-08', categoryId: food.id }))
    await ada.post('/api/records').send(
      recordInput({
        amount: 500_000,
        type: 'INCOME',
        date: '2026-12-08',
        categoryId: salary.id,
      }),
    )
    await ada
      .post('/api/records')
      .send(recordInput({ amount: 9_000, date: '2026-11-30', categoryId: food.id }))

    const summary = await ada.get('/api/budgets').query({ today: '2026-12-08' })
    const budgets = summary.body.data.budgets as BudgetBody[]

    expect(budgets).toHaveLength(2)
    expect(findBudget(budgets, 'OVERALL')).toMatchObject({
      amount: 100_000,
      spent: 25_000,
      remaining: 75_000,
      percent: 25,
    })
    expect(findBudget(budgets, 'CATEGORY')).toMatchObject({
      amount: 50_000,
      spent: 25_000,
      remaining: 25_000,
      percent: 50,
      category: { id: food.id, name: 'Food' },
    })
  })

  it('uses Monday-based weeks and converts amounts when the period changes', async () => {
    const ada = await signedInAgent()
    const food = categoryNamed(await listCategories(ada), 'Food', 'EXPENSE')

    await ada.put('/api/budgets/overall').send({ amount: 31_000 })
    await ada.put(`/api/budgets/categories/${food.id}`).send({ amount: 15_500 })

    const weekly = await ada.put('/api/budgets/period').send({ period: 'WEEKLY' })
    const budgets = weekly.body.data.budgets as BudgetBody[]

    expect(weekly.status).toBe(200)
    expect(weekly.body.data.budgetPeriod).toBe('WEEKLY')
    expect(weekly.body.data.period).toEqual({ start: '2026-12-07', end: '2026-12-13' })
    expect(findBudget(budgets, 'OVERALL').amount).toBe(7_000)
    expect(findBudget(budgets, 'CATEGORY').amount).toBe(3_500)
  })

  it('rejects income categories and deletes budgets', async () => {
    const ada = await signedInAgent()
    const categories = await listCategories(ada)
    const food = categoryNamed(categories, 'Food', 'EXPENSE')
    const salary = categoryNamed(categories, 'Salary', 'INCOME')

    await ada.put('/api/budgets/overall').send({ amount: 10_000 })
    await ada.put(`/api/budgets/categories/${food.id}`).send({ amount: 5_000 })

    const invalid = await ada.put(`/api/budgets/categories/${salary.id}`).send({ amount: 5_000 })
    expect(invalid.status).toBe(400)
    expect(invalid.body.error.code).toBe('INVALID_BUDGET_CATEGORY')

    const removedCategory = await ada.delete(`/api/budgets/categories/${food.id}`)
    expect(removedCategory.status).toBe(200)
    expect(
      (removedCategory.body.data.budgets as BudgetBody[]).some((item) => item.scope === 'CATEGORY'),
    ).toBe(false)

    const removedOverall = await ada.delete('/api/budgets/overall')
    expect(removedOverall.status).toBe(200)
    expect(removedOverall.body.data.budgets).toHaveLength(0)
  })

  it("does not let a user budget another user's category", async () => {
    const ada = await signedInAgent()
    const food = categoryNamed(await listCategories(ada), 'Food', 'EXPENSE')
    const grace = await signedInAgent('grace@example.com')
    await listCategories(grace)

    const response = await grace.put(`/api/budgets/categories/${food.id}`).send({ amount: 5_000 })

    expect(response.status).toBe(404)
    expect(response.body.error.code).toBe('CATEGORY_NOT_FOUND')
  })

  it('creates 80% and 100% alerts without duplicates and tracks read state', async () => {
    const ada = await signedInAgent()
    const food = categoryNamed(await listCategories(ada), 'Food', 'EXPENSE')
    await ada.put('/api/budgets/overall').send({ amount: 10_000 })

    await ada
      .post('/api/records')
      .send(recordInput({ amount: 8_000, date: '2026-12-08', categoryId: food.id }))

    const first = await ada.get('/api/alerts')
    expect(first.status).toBe(200)
    expect(first.body.data.unreadCount).toBe(1)
    expect(first.body.data.alerts).toHaveLength(1)
    expect(first.body.data.alerts[0]).toMatchObject({
      level: 'EIGHTY',
      isRead: false,
      periodStart: '2026-12-01',
      budget: { scope: 'OVERALL', amount: 10_000, category: null },
    })

    await ada
      .post('/api/records')
      .send(recordInput({ amount: 2_000, date: '2026-12-08', categoryId: food.id }))

    const second = await ada.get('/api/alerts')
    expect(second.body.data.unreadCount).toBe(2)
    expect(
      (second.body.data.alerts as Array<{ level: string }>).map((alert) => alert.level).sort(),
    ).toEqual(['EIGHTY', 'HUNDRED'])

    await ada
      .post('/api/records')
      .send(recordInput({ amount: 1_000, date: '2026-12-08', categoryId: food.id }))

    const third = await ada.get('/api/alerts')
    expect(third.body.data.alerts).toHaveLength(2)

    const alertId = (third.body.data.alerts[0] as { id: string }).id
    expect((await ada.post(`/api/alerts/${alertId}/read`)).status).toBe(200)
    expect((await ada.get('/api/alerts')).body.data.unreadCount).toBe(1)

    expect((await ada.post('/api/alerts/read-all')).status).toBe(200)
    expect((await ada.get('/api/alerts')).body.data.unreadCount).toBe(0)
  })

  it('creates category alerts and respects the alert preference', async () => {
    const ada = await signedInAgent()
    const food = categoryNamed(await listCategories(ada), 'Food', 'EXPENSE')

    await ada.put(`/api/budgets/categories/${food.id}`).send({ amount: 5_000 })
    await ada
      .post('/api/records')
      .send(recordInput({ amount: 4_000, date: '2026-12-08', categoryId: food.id }))

    const categoryAlerts = await ada.get('/api/alerts')
    expect(categoryAlerts.body.data.alerts).toHaveLength(1)
    expect(categoryAlerts.body.data.alerts[0]).toMatchObject({
      level: 'EIGHTY',
      budget: { scope: 'CATEGORY', category: { id: food.id, name: 'Food' } },
    })

    const grace = await signedInAgent('grace@example.com')
    const graceFood = categoryNamed(await listCategories(grace), 'Food', 'EXPENSE')
    await grace.put('/api/budgets/preferences').send({ preference: 'EIGHTY' })
    await grace.put('/api/budgets/overall').send({ amount: 10_000 })
    await grace
      .post('/api/records')
      .send(recordInput({ amount: 10_000, date: '2026-12-08', categoryId: graceFood.id }))

    const graceAlerts = await grace.get('/api/alerts')
    expect(graceAlerts.body.data.alerts).toHaveLength(1)
    expect(graceAlerts.body.data.alerts[0].level).toBe('EIGHTY')
  })

  it('requires a session', async () => {
    expect((await request(app).get('/api/budgets')).status).toBe(401)
    expect((await request(app).get('/api/alerts')).status).toBe(401)
    expect((await request(app).put('/api/budgets/overall').send({ amount: 100 })).status).toBe(401)
  })

  it('validates budget input', async () => {
    const ada = await signedInAgent()

    const response = await ada.put('/api/budgets/overall').send({ amount: 0 })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
  })
})
