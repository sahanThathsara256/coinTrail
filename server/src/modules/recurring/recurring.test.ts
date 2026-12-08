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

interface RecurringRuleBody {
  id: string
  title: string
  amount: number
  frequency: 'WEEKLY' | 'MONTHLY' | 'YEARLY'
  nextDueDate: string
  isSubscription: boolean
  category: CategoryBody
  monthlyAmount: number
  isDue: boolean
}

interface RecurringListBody {
  today: string
  rules: RecurringRuleBody[]
  dueCount: number
  subscriptionMonthlyTotal: number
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

function ruleInput(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Rent',
    amount: 120_000,
    frequency: 'MONTHLY',
    nextDueDate: '2026-12-20',
    isSubscription: false,
    ...overrides,
  }
}

describe.skipIf(!hasTestDatabase)('recurring expenses API', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
  })

  it('creates, lists, updates, and deletes a recurring expense', async () => {
    const ada = await signedInAgent()
    const rent = categoryNamed(await listCategories(ada), 'Rent', 'EXPENSE')

    const created = await ada
      .post('/api/recurring')
      .send(ruleInput({ categoryId: rent.id, nextDueDate: '2026-12-20' }))

    expect(created.status).toBe(201)
    expect(created.body.data.rule).toMatchObject({
      title: 'Rent',
      amount: 120_000,
      frequency: 'MONTHLY',
      nextDueDate: '2026-12-20',
      isSubscription: false,
      monthlyAmount: 120_000,
      isDue: false,
      category: { id: rent.id, name: 'Rent' },
    })

    const rule = created.body.data.rule as RecurringRuleBody
    const before = await ada.get('/api/recurring').query({ today: '2026-12-19' })
    expect(before.status).toBe(200)
    expect((before.body.data as RecurringListBody).dueCount).toBe(0)

    const due = await ada.get('/api/recurring').query({ today: '2026-12-20' })
    expect((due.body.data as RecurringListBody).dueCount).toBe(1)
    expect((due.body.data.rules as RecurringRuleBody[])[0]?.isDue).toBe(true)

    const updated = await ada.patch(`/api/recurring/${rule.id}`).send(
      ruleInput({
        categoryId: rent.id,
        title: 'Apartment rent',
        amount: 130_000,
        frequency: 'YEARLY',
        nextDueDate: '2027-01-02',
        isSubscription: true,
      }),
    )

    expect(updated.status).toBe(200)
    expect(updated.body.data.rule).toMatchObject({
      title: 'Apartment rent',
      amount: 130_000,
      frequency: 'YEARLY',
      nextDueDate: '2027-01-02',
      isSubscription: true,
      monthlyAmount: Math.round(130_000 / 12),
    })

    const deleted = await ada.delete(`/api/recurring/${rule.id}`)
    expect(deleted.status).toBe(200)
    expect((await ada.get('/api/recurring')).body.data.rules).toHaveLength(0)
  })

  it('confirms a due rule, creates one record dated the due date, and advances the rule', async () => {
    const ada = await signedInAgent()
    const rent = categoryNamed(await listCategories(ada), 'Rent', 'EXPENSE')
    const created = await ada.post('/api/recurring').send(
      ruleInput({
        categoryId: rent.id,
        frequency: 'WEEKLY',
        amount: 15_000,
        nextDueDate: '2026-12-07',
      }),
    )
    const rule = created.body.data.rule as RecurringRuleBody

    const confirmed = await ada
      .post(`/api/recurring/${rule.id}/confirm`)
      .send({ today: '2026-12-08' })

    expect(confirmed.status).toBe(200)
    expect(confirmed.body.data.record).toMatchObject({
      title: 'Rent',
      amount: 15_000,
      type: 'EXPENSE',
      date: '2026-12-07',
      category: { id: rent.id },
    })
    expect(confirmed.body.data.rule).toMatchObject({
      nextDueDate: '2026-12-14',
      isDue: false,
    })

    const records = await ada.get('/api/records')
    expect(records.body.data.records).toHaveLength(1)
    expect(records.body.data.records[0]).toMatchObject({ date: '2026-12-07', amount: 15_000 })

    const again = await ada.post(`/api/recurring/${rule.id}/confirm`).send({ today: '2026-12-08' })
    expect(again.status).toBe(400)
    expect(again.body.error.code).toBe('RECURRING_NOT_DUE')
    expect((await ada.get('/api/records')).body.data.records).toHaveLength(1)
  })

  it('jumps past missed periods and clamps month ends without drifting', async () => {
    const ada = await signedInAgent()
    const categories = await listCategories(ada)
    const bills = categoryNamed(categories, 'Bills', 'EXPENSE')

    const weekly = await ada.post('/api/recurring').send(
      ruleInput({
        title: 'Cleaner',
        categoryId: bills.id,
        frequency: 'WEEKLY',
        nextDueDate: '2026-11-02',
      }),
    )
    const weeklyRule = weekly.body.data.rule as RecurringRuleBody

    const weeklyConfirm = await ada
      .post(`/api/recurring/${weeklyRule.id}/confirm`)
      .send({ today: '2026-12-08' })
    expect(weeklyConfirm.status).toBe(200)
    expect(weeklyConfirm.body.data.record.date).toBe('2026-11-02')
    expect(weeklyConfirm.body.data.rule.nextDueDate).toBe('2026-12-14')

    const monthly = await ada.post('/api/recurring').send(
      ruleInput({
        title: 'Insurance',
        categoryId: bills.id,
        frequency: 'MONTHLY',
        nextDueDate: '2026-01-31',
      }),
    )
    const monthlyRule = monthly.body.data.rule as RecurringRuleBody

    const monthlyConfirm = await ada
      .post(`/api/recurring/${monthlyRule.id}/confirm`)
      .send({ today: '2026-03-01' })
    expect(monthlyConfirm.status).toBe(200)
    expect(monthlyConfirm.body.data.rule.nextDueDate).toBe('2026-03-31')

    const yearly = await ada.post('/api/recurring').send(
      ruleInput({
        title: 'Domain',
        categoryId: bills.id,
        frequency: 'YEARLY',
        nextDueDate: '2024-02-29',
      }),
    )
    const yearlyRule = yearly.body.data.rule as RecurringRuleBody

    const yearlyConfirm = await ada
      .post(`/api/recurring/${yearlyRule.id}/confirm`)
      .send({ today: '2026-03-01' })
    expect(yearlyConfirm.status).toBe(200)
    expect(yearlyConfirm.body.data.rule.nextDueDate).toBe('2027-02-28')
  })

  it('skips a due rule without creating a record', async () => {
    const ada = await signedInAgent()
    const rent = categoryNamed(await listCategories(ada), 'Rent', 'EXPENSE')
    const created = await ada
      .post('/api/recurring')
      .send(ruleInput({ categoryId: rent.id, nextDueDate: '2026-12-01' }))
    const rule = created.body.data.rule as RecurringRuleBody

    const skipped = await ada.post(`/api/recurring/${rule.id}/skip`).send({ today: '2026-12-08' })

    expect(skipped.status).toBe(200)
    expect(skipped.body.data.rule).toMatchObject({ nextDueDate: '2027-01-01', isDue: false })
    expect((await ada.get('/api/records')).body.data.records).toHaveLength(0)
  })

  it('totals subscription costs as an exact monthly amount', async () => {
    const ada = await signedInAgent()
    const subscriptions = categoryNamed(await listCategories(ada), 'Subscriptions', 'EXPENSE')

    for (const rule of [
      { title: 'Music', amount: 1_300, frequency: 'WEEKLY' },
      { title: 'Storage', amount: 2_000, frequency: 'MONTHLY' },
      { title: 'Software', amount: 12_000, frequency: 'YEARLY' },
    ]) {
      const response = await ada.post('/api/recurring').send(
        ruleInput({
          ...rule,
          categoryId: subscriptions.id,
          isSubscription: true,
          nextDueDate: '2026-12-20',
        }),
      )
      expect(response.status).toBe(201)
    }

    await ada.post('/api/recurring').send(
      ruleInput({
        title: 'Gym',
        amount: 5_000,
        categoryId: subscriptions.id,
        isSubscription: false,
        nextDueDate: '2026-12-20',
      }),
    )

    const list = await ada.get('/api/recurring').query({ today: '2026-12-08' })
    const data = list.body.data as RecurringListBody

    expect(data.subscriptionMonthlyTotal).toBe(5_633 + 2_000 + 1_000)
    expect(Object.fromEntries(data.rules.map((rule) => [rule.title, rule.monthlyAmount]))).toEqual({
      Music: 5_633,
      Storage: 2_000,
      Software: 1_000,
      Gym: 5_000,
    })
  })

  it('rejects income categories', async () => {
    const ada = await signedInAgent()
    const salary = categoryNamed(await listCategories(ada), 'Salary', 'INCOME')

    const response = await ada.post('/api/recurring').send(ruleInput({ categoryId: salary.id }))

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_RECURRING_CATEGORY')
  })

  it("never lets a user read or change another user's recurring expenses", async () => {
    const ada = await signedInAgent()
    const rent = categoryNamed(await listCategories(ada), 'Rent', 'EXPENSE')
    const created = await ada
      .post('/api/recurring')
      .send(ruleInput({ categoryId: rent.id, nextDueDate: '2026-12-01' }))
    const rule = created.body.data.rule as RecurringRuleBody

    const grace = await signedInAgent('grace@example.com')
    const graceRent = categoryNamed(await listCategories(grace), 'Rent', 'EXPENSE')
    expect((await grace.get('/api/recurring')).body.data.rules).toHaveLength(0)

    const update = await grace
      .patch(`/api/recurring/${rule.id}`)
      .send(ruleInput({ categoryId: graceRent.id }))
    expect(update.status).toBe(404)
    expect(update.body.error.code).toBe('RECURRING_NOT_FOUND')

    const confirm = await grace
      .post(`/api/recurring/${rule.id}/confirm`)
      .send({ today: '2026-12-08' })
    expect(confirm.status).toBe(404)

    const remove = await grace.delete(`/api/recurring/${rule.id}`)
    expect(remove.status).toBe(404)

    expect((await ada.get('/api/recurring')).body.data.rules).toHaveLength(1)
  })

  it('requires a session and validates input', async () => {
    expect((await request(app).get('/api/recurring')).status).toBe(401)
    expect((await request(app).post('/api/recurring').send(ruleInput())).status).toBe(401)

    const ada = await signedInAgent()
    const response = await ada.post('/api/recurring').send({
      title: '',
      amount: 0,
      frequency: 'DAILY',
      nextDueDate: 'not-a-date',
      isSubscription: false,
    })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'title' }),
        expect.objectContaining({ path: 'amount' }),
        expect.objectContaining({ path: 'frequency' }),
        expect.objectContaining({ path: 'nextDueDate' }),
      ]),
    )
  })
})
