import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app.js'
import { hasTestDatabase, resetDatabase } from '../../test/db.js'
import {
  clearMailbox,
  latestEmailChangeToken,
  latestVerificationToken,
} from '../../test/mailbox.js'

const app = createApp()

type Agent = ReturnType<typeof request.agent>

const password = 'analytical-engine'
const email = 'ada@example.com'

async function signedInAgent(): Promise<Agent> {
  const agent = request.agent(app)

  await agent.post('/api/auth/sign-up').send({ name: 'Ada Lovelace', email, password })
  const token = await latestVerificationToken()
  await agent.post('/api/auth/verify-email').send({ token })
  await agent.post('/api/auth/sign-in').send({ email, password })

  return agent
}

describe.skipIf(!hasTestDatabase)('settings API', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
  })

  it('returns the settings on the signed-in user and updates them', async () => {
    const ada = await signedInAgent()

    const initial = await ada.get('/api/auth/me')
    expect(initial.status).toBe(200)
    expect(initial.body.data.user).toMatchObject({
      currency: 'USD',
      currencyChosenAt: null,
      themePreference: 'SYSTEM',
      aiEnabled: true,
      receiptScanningEnabled: true,
      chatInsightsEnabled: true,
      hasPassword: true,
    })

    const updated = await ada.patch('/api/auth/settings').send({
      name: 'Ada Byron',
      themePreference: 'DARK',
      aiEnabled: false,
      receiptScanningEnabled: false,
      chatInsightsEnabled: false,
    })

    expect(updated.status).toBe(200)
    expect(updated.body.data.user).toMatchObject({
      name: 'Ada Byron',
      themePreference: 'DARK',
      aiEnabled: false,
      receiptScanningEnabled: false,
      chatInsightsEnabled: false,
    })

    const me = await ada.get('/api/auth/me')
    expect(me.body.data.user.name).toBe('Ada Byron')
    expect(me.body.data.user.themePreference).toBe('DARK')
  })

  it('rejects an empty settings update and unknown values', async () => {
    const ada = await signedInAgent()

    const empty = await ada.patch('/api/auth/settings').send({})
    expect(empty.status).toBe(400)
    expect(empty.body.error.code).toBe('VALIDATION_ERROR')

    const theme = await ada.patch('/api/auth/settings').send({ themePreference: 'BLUE' })
    expect(theme.status).toBe(400)
  })

  it('allows the currency to be chosen once', async () => {
    const ada = await signedInAgent()

    const invalid = await ada.put('/api/auth/currency').send({ currency: 'ZZZZ' })
    expect(invalid.status).toBe(400)

    const chosen = await ada.put('/api/auth/currency').send({ currency: 'eur' })
    expect(chosen.status).toBe(200)
    expect(chosen.body.data.user.currency).toBe('EUR')
    expect(chosen.body.data.user.currencyChosenAt).toEqual(expect.any(String))

    const again = await ada.put('/api/auth/currency').send({ currency: 'GBP' })
    expect(again.status).toBe(409)
    expect(again.body.error.code).toBe('CURRENCY_ALREADY_SET')

    const me = await ada.get('/api/auth/me')
    expect(me.body.data.user.currency).toBe('EUR')
  })

  it('changes the password after checking the current one', async () => {
    const ada = await signedInAgent()

    const wrong = await ada
      .post('/api/auth/change-password')
      .send({ currentPassword: 'not-my-password', newPassword: 'new-secret-123' })
    expect(wrong.status).toBe(400)
    expect(wrong.body.error.code).toBe('INVALID_PASSWORD')

    const missing = await ada
      .post('/api/auth/change-password')
      .send({ newPassword: 'new-secret-123' })
    expect(missing.status).toBe(400)
    expect(missing.body.error.code).toBe('CURRENT_PASSWORD_REQUIRED')

    const changed = await ada
      .post('/api/auth/change-password')
      .send({ currentPassword: password, newPassword: 'new-secret-123' })
    expect(changed.status).toBe(200)

    const oldPassword = await request(app).post('/api/auth/sign-in').send({ email, password })
    expect(oldPassword.status).toBe(401)

    const newPassword = await request(app)
      .post('/api/auth/sign-in')
      .send({ email, password: 'new-secret-123' })
    expect(newPassword.status).toBe(200)
  })

  it('verifies a new email before changing it', async () => {
    const ada = await signedInAgent()

    const same = await ada
      .post('/api/auth/email-change')
      .send({ newEmail: email, currentPassword: password })
    expect(same.status).toBe(400)
    expect(same.body.error.code).toBe('EMAIL_UNCHANGED')

    const wrongPassword = await ada
      .post('/api/auth/email-change')
      .send({ newEmail: 'new@example.com', currentPassword: 'wrong-password' })
    expect(wrongPassword.status).toBe(400)
    expect(wrongPassword.body.error.code).toBe('INVALID_PASSWORD')

    const requested = await ada
      .post('/api/auth/email-change')
      .send({ newEmail: 'new@example.com', currentPassword: password })
    expect(requested.status).toBe(200)

    const token = await latestEmailChangeToken()
    const confirmed = await ada.post('/api/auth/email-change/confirm').send({ token })
    expect(confirmed.status).toBe(200)
    expect(confirmed.body.data.user.email).toBe('new@example.com')

    const me = await ada.get('/api/auth/me')
    expect(me.body.data.user.email).toBe('new@example.com')

    const reused = await ada.post('/api/auth/email-change/confirm').send({ token })
    expect(reused.status).toBe(400)
    expect(reused.body.error.code).toBe('INVALID_EMAIL_CHANGE_TOKEN')
  })

  it('rejects a new email that belongs to another account', async () => {
    const ada = await signedInAgent()

    await request(app)
      .post('/api/auth/sign-up')
      .send({ name: 'Grace Hopper', email: 'grace@example.com', password })

    const response = await ada
      .post('/api/auth/email-change')
      .send({ newEmail: 'grace@example.com', currentPassword: password })

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('EMAIL_IN_USE')
  })

  it('requires a session for every settings route except the confirmation link', async () => {
    expect((await request(app).patch('/api/auth/settings').send({ name: 'Ada' })).status).toBe(401)
    expect((await request(app).put('/api/auth/currency').send({ currency: 'EUR' })).status).toBe(
      401,
    )
    expect((await request(app).post('/api/auth/change-password').send({})).status).toBe(401)
    expect((await request(app).post('/api/auth/email-change').send({})).status).toBe(401)
    expect(
      (
        await request(app)
          .post('/api/auth/email-change/confirm')
          .send({ token: 'x'.repeat(30) })
      ).status,
    ).toBe(400)
  })
})
