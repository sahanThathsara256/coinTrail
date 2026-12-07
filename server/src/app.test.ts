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
    expect(response.body.components.schemas).toHaveProperty('SignUpInput')
    expect(response.body.components.schemas).toHaveProperty('DeleteAccountInput')
  })
})
