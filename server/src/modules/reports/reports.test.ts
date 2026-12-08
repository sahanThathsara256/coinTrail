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
}

interface ReportBody {
  period: { start: string | null; end: string | null }
  previousPeriod: { start: string; end: string } | null
  totals: { income: number; expenses: number; net: number; recordCount: number }
  previousTotals: { income: number; expenses: number; net: number; recordCount: number } | null
  comparison: {
    income: { current: number; previous: number; change: number; percentChange: number | null }
    expenses: { current: number; previous: number; change: number; percentChange: number | null }
    net: { current: number; previous: number; change: number; percentChange: number | null }
  } | null
  byCategory: Array<{ categoryId: string; name: string; amount: number; percent: number }>
  daily: Array<{ date: string; income: number; expenses: number }>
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

async function addRecord(
  agent: Agent,
  input: {
    title: string
    amount: number
    type: 'EXPENSE' | 'INCOME'
    date: string
    categoryId: string
  },
) {
  const response = await agent.post('/api/records').send({
    description: null,
    notes: null,
    tags: [],
    ...input,
  })

  expect(response.status).toBe(201)
}

async function seedRecords(agent: Agent) {
  const categories = await listCategories(agent)
  const food = categoryNamed(categories, 'Food', 'EXPENSE')
  const rent = categoryNamed(categories, 'Rent', 'EXPENSE')
  const salary = categoryNamed(categories, 'Salary', 'INCOME')

  await addRecord(agent, {
    title: 'Rent',
    amount: 100_000,
    type: 'EXPENSE',
    date: '2026-12-01',
    categoryId: rent.id,
  })
  await addRecord(agent, {
    title: 'Salary',
    amount: 500_000,
    type: 'INCOME',
    date: '2026-12-05',
    categoryId: salary.id,
  })
  await addRecord(agent, {
    title: 'Groceries',
    amount: 25_000,
    type: 'EXPENSE',
    date: '2026-12-08',
    categoryId: food.id,
  })
  await addRecord(agent, {
    title: 'Lunch',
    amount: 10_000,
    type: 'EXPENSE',
    date: '2026-11-15',
    categoryId: food.id,
  })
  await addRecord(agent, {
    title: 'Old salary',
    amount: 400_000,
    type: 'INCOME',
    date: '2026-11-20',
    categoryId: salary.id,
  })

  return { food, rent, salary }
}

describe.skipIf(!hasTestDatabase)('reports API', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
  })

  it('returns totals, category spending, daily totals, and the previous-period comparison', async () => {
    const ada = await signedInAgent()
    const { food, rent } = await seedRecords(ada)

    const response = await ada.get('/api/reports').query({ from: '2026-12-01', to: '2026-12-31' })

    expect(response.status).toBe(200)
    const report = response.body.data as ReportBody

    expect(report.period).toEqual({ start: '2026-12-01', end: '2026-12-31' })
    expect(report.totals).toEqual({
      income: 500_000,
      expenses: 125_000,
      net: 375_000,
      recordCount: 3,
    })

    expect(report.byCategory).toEqual([
      { categoryId: rent.id, name: 'Rent', amount: 100_000, percent: 80 },
      { categoryId: food.id, name: 'Food', amount: 25_000, percent: 20 },
    ])

    expect(report.daily).toEqual([
      { date: '2026-12-01', income: 0, expenses: 100_000 },
      { date: '2026-12-05', income: 500_000, expenses: 0 },
      { date: '2026-12-08', income: 0, expenses: 25_000 },
    ])

    expect(report.previousPeriod).toEqual({ start: '2026-10-31', end: '2026-11-30' })
    expect(report.previousTotals).toEqual({
      income: 400_000,
      expenses: 10_000,
      net: 390_000,
      recordCount: 2,
    })
    expect(report.comparison).toEqual({
      income: { current: 500_000, previous: 400_000, change: 100_000, percentChange: 25 },
      expenses: { current: 125_000, previous: 10_000, change: 115_000, percentChange: 1_150 },
      net: { current: 375_000, previous: 390_000, change: -15_000, percentChange: -3.8 },
    })
  })

  it('uses the full data range and skips the comparison for all time', async () => {
    const ada = await signedInAgent()
    await seedRecords(ada)

    const response = await ada.get('/api/reports')

    expect(response.status).toBe(200)
    const report = response.body.data as ReportBody

    expect(report.period).toEqual({ start: '2026-11-15', end: '2026-12-08' })
    expect(report.previousPeriod).toBeNull()
    expect(report.previousTotals).toBeNull()
    expect(report.comparison).toBeNull()
    expect(report.totals.recordCount).toBe(5)
    expect(report.totals.expenses).toBe(135_000)
    expect(report.totals.income).toBe(900_000)
  })

  it('returns an empty report for a user with no records', async () => {
    const ada = await signedInAgent()

    const response = await ada.get('/api/reports')

    expect(response.status).toBe(200)
    expect(response.body.data).toMatchObject({
      period: { start: null, end: null },
      previousPeriod: null,
      totals: { income: 0, expenses: 0, net: 0, recordCount: 0 },
      previousTotals: null,
      comparison: null,
      byCategory: [],
      daily: [],
    })
  })

  it("only includes the signed-in user's records", async () => {
    const ada = await signedInAgent()
    await seedRecords(ada)

    const grace = await signedInAgent('grace@example.com')
    await listCategories(grace)

    const response = await grace.get('/api/reports').query({ from: '2026-12-01', to: '2026-12-31' })

    expect(response.status).toBe(200)
    expect((response.body.data as ReportBody).totals.recordCount).toBe(0)
    expect((response.body.data as ReportBody).byCategory).toEqual([])
  })

  it('validates the date range', async () => {
    const ada = await signedInAgent()

    const partial = await ada.get('/api/reports').query({ from: '2026-12-01' })
    expect(partial.status).toBe(400)
    expect(partial.body.error.code).toBe('INVALID_REPORT_RANGE')

    const reversed = await ada.get('/api/reports').query({ from: '2026-12-31', to: '2026-12-01' })
    expect(reversed.status).toBe(400)
    expect(reversed.body.error.code).toBe('INVALID_REPORT_RANGE')

    const invalid = await ada.get('/api/reports').query({ from: 'nope', to: '2026-12-01' })
    expect(invalid.status).toBe(400)
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('returns the PDF report', async () => {
    const ada = await signedInAgent()
    await seedRecords(ada)

    const response = await ada
      .get('/api/reports/pdf')
      .query({ from: '2026-12-01', to: '2026-12-31' })
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => chunks.push(chunk))
        res.on('end', () => callback(null, Buffer.concat(chunks)))
      })

    expect(response.status).toBe(200)
    expect(response.headers['content-type']).toContain('application/pdf')
    expect(response.headers['content-disposition']).toContain('cointrail-report-2026-12-31.pdf')
    expect(Buffer.isBuffer(response.body)).toBe(true)
    expect((response.body as Buffer).subarray(0, 4).toString()).toBe('%PDF')
  })

  it('requires a session', async () => {
    expect((await request(app).get('/api/reports')).status).toBe(401)
    expect((await request(app).get('/api/reports/pdf')).status).toBe(401)
  })
})
