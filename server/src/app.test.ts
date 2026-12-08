import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from './app.js'

const app = createApp()

describe('app', () => {
  it('serves a health check', async () => {
    const response = await request(app).get('/api/health')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ data: { status: 'ok' } })
  })

  it('returns the agreed error shape for unknown routes', async () => {
    const response = await request(app).get('/api/does-not-exist')

    expect(response.status).toBe(404)
    expect(response.body.error.code).toBe('NOT_FOUND')
  })

  it('publishes the OpenAPI document with the auth routes', async () => {
    const response = await request(app).get('/openapi.json')

    expect(response.status).toBe(200)
    expect(response.body.paths).toHaveProperty('/api/auth/sign-up')
    expect(response.body.paths).toHaveProperty('/api/auth/sign-in')
    expect(response.body.paths).toHaveProperty('/api/auth/forgot-password')
    expect(response.body.paths).toHaveProperty('/api/auth/reset-password')
    expect(response.body.paths).toHaveProperty('/api/auth/google')
    expect(response.body.paths).toHaveProperty('/api/auth/delete-account')
    expect(response.body.paths).toHaveProperty('/api/categories')
    expect(response.body.paths).toHaveProperty('/api/records')
    expect(response.body.paths).toHaveProperty('/api/records/{id}')
    expect(response.body.paths).toHaveProperty('/api/budgets')
    expect(response.body.paths).toHaveProperty('/api/budgets/overall')
    expect(response.body.paths).toHaveProperty('/api/alerts')
    expect(response.body.paths).toHaveProperty('/api/goals')
    expect(response.body.paths).toHaveProperty('/api/recurring')
    expect(response.body.paths).toHaveProperty('/api/reports')
    expect(response.body.paths).toHaveProperty('/api/reports/pdf')
    expect(response.body.components.schemas).toHaveProperty('SignUpInput')
    expect(response.body.components.schemas).toHaveProperty('DeleteAccountInput')
    expect(response.body.components.schemas).toHaveProperty('RecordInput')
    expect(response.body.components.schemas).toHaveProperty('BudgetSummary')
    expect(response.body.components.schemas).toHaveProperty('Goal')
    expect(response.body.components.schemas).toHaveProperty('RecurringRule')
    expect(response.body.components.schemas).toHaveProperty('Report')
  })
})
