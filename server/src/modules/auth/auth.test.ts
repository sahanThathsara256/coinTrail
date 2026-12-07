import bcrypt from 'bcryptjs'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app.js'
import { prisma } from '../../shared/prisma.js'
import { hasTestDatabase, resetDatabase } from '../../test/db.js'
import {
  clearMailbox,
  latestPasswordResetToken,
  latestVerificationToken,
  readMailbox,
} from '../../test/mailbox.js'

const googleVerification = vi.hoisted(() => ({
  shouldFail: false,
  payload: {
    sub: 'google-user-1',
    email: 'ada@example.com',
    email_verified: true,
    name: 'Ada Lovelace',
  } as Record<string, unknown>,
}))

vi.mock('google-auth-library', () => ({
  OAuth2Client: class {
    async verifyIdToken() {
      if (googleVerification.shouldFail) {
        throw new Error('Invalid token signature')
      }

      return { getPayload: () => googleVerification.payload }
    }
  },
}))

const app = createApp()

type Agent = ReturnType<typeof request.agent>

const validUser = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'analytical-engine',
}

function cookieValue(response: request.Response, name: string): string {
  const header = response.headers['set-cookie']
  const cookies: string[] = Array.isArray(header) ? header : header ? [header] : []
  const cookie = cookies.find((value) => value.startsWith(`${name}=`))

  if (!cookie) {
    throw new Error(`Expected the ${name} cookie to be set.`)
  }

  return cookie.split(';')[0]?.slice(name.length + 1) ?? ''
}

async function verify(agent: Agent, token: string): Promise<void> {
  const response = await agent.post('/api/auth/verify-email').send({ token })
  expect(response.status).toBe(200)
}

async function signUpAndVerify(agent: Agent): Promise<void> {
  const response = await agent.post('/api/auth/sign-up').send(validUser)
  expect(response.status).toBe(201)
  await verify(agent, await latestVerificationToken())
}

async function signIn(agent: Agent): Promise<request.Response> {
  const response = await agent.post('/api/auth/sign-in').send({
    email: validUser.email,
    password: validUser.password,
  })
  expect(response.status).toBe(200)
  return response
}

describe.skipIf(!hasTestDatabase)('auth API', () => {
  beforeEach(async () => {
    await resetDatabase()
    await clearMailbox()
    googleVerification.shouldFail = false
    googleVerification.payload = {
      sub: 'google-user-1',
      email: validUser.email,
      email_verified: true,
      name: validUser.name,
    }
  })

  it('creates an unverified account and stores a hashed password', async () => {
    const response = await request(app).post('/api/auth/sign-up').send(validUser)

    expect(response.status).toBe(201)
    expect(response.body.data.message).toContain('verify')

    const user = await prisma.user.findUnique({ where: { email: validUser.email } })
    expect(user).not.toBeNull()
    expect(user?.emailVerifiedAt).toBeNull()
    expect(user?.passwordHash).not.toBe(validUser.password)
    await expect(bcrypt.compare(validUser.password, user?.passwordHash ?? '')).resolves.toBe(true)

    const messages = await readMailbox()
    expect(messages).toHaveLength(1)
    expect(messages[0]?.to).toBe(validUser.email)
    expect(messages[0]?.subject).toContain('Verify')
  })

  it('blocks sign-in until the email is verified', async () => {
    const agent = request.agent(app)
    await agent.post('/api/auth/sign-up').send(validUser)

    const response = await agent.post('/api/auth/sign-in').send({
      email: validUser.email,
      password: validUser.password,
    })

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('EMAIL_NOT_VERIFIED')
  })

  it('verifies the email, signs in, and returns the user from /me', async () => {
    const agent = request.agent(app)
    await signUpAndVerify(agent)

    const signInResponse = await signIn(agent)
    expect(signInResponse.body.data.user.email).toBe(validUser.email)
    expect(signInResponse.body.data.user.emailVerifiedAt).toEqual(expect.any(String))

    const accessCookie = cookieValue(signInResponse, 'ct_access')
    expect(accessCookie.length).toBeGreaterThan(20)
    expect(cookieValue(signInResponse, 'ct_refresh').length).toBeGreaterThan(20)

    const me = await agent.get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.body.data.user).toMatchObject({
      name: validUser.name,
      email: validUser.email,
    })

    const anonymous = await request(app).get('/api/auth/me')
    expect(anonymous.status).toBe(401)
    expect(anonymous.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('creates a verified Google account and sets session cookies', async () => {
    const agent = request.agent(app)
    const response = await agent
      .post('/api/auth/google')
      .send({ credential: 'google-credential-value' })

    expect(response.status).toBe(200)
    expect(response.body.data.user).toMatchObject({
      name: validUser.name,
      email: validUser.email,
    })
    expect(response.body.data.user.emailVerifiedAt).toEqual(expect.any(String))
    expect(cookieValue(response, 'ct_access').length).toBeGreaterThan(20)
    expect(cookieValue(response, 'ct_refresh').length).toBeGreaterThan(20)

    const user = await prisma.user.findUnique({ where: { email: validUser.email } })
    expect(user?.googleId).toBe('google-user-1')
    expect(user?.passwordHash).toBeNull()

    const me = await agent.get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.body.data.user.email).toBe(validUser.email)
  })

  it('links Google to an existing verified password account', async () => {
    const agent = request.agent(app)
    await signUpAndVerify(agent)

    const response = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'google-credential-value' })
    expect(response.status).toBe(200)

    const user = await prisma.user.findUnique({ where: { email: validUser.email } })
    expect(user?.googleId).toBe('google-user-1')
    expect(user?.passwordHash).not.toBeNull()

    const passwordSignIn = await request(app).post('/api/auth/sign-in').send({
      email: validUser.email,
      password: validUser.password,
    })
    expect(passwordSignIn.status).toBe(200)
  })

  it('verifies an existing unverified account when Google signs in', async () => {
    await request(app).post('/api/auth/sign-up').send(validUser)

    const response = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'google-credential-value' })
    expect(response.status).toBe(200)

    const user = await prisma.user.findUnique({ where: { email: validUser.email } })
    expect(user?.googleId).toBe('google-user-1')
    expect(user?.emailVerifiedAt).not.toBeNull()
  })

  it('rejects an invalid Google credential', async () => {
    googleVerification.shouldFail = true

    const response = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'bad-google-credential' })

    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('INVALID_GOOGLE_TOKEN')
    await expect(prisma.user.count()).resolves.toBe(0)
  })

  it('rejects a Google account whose email is not verified', async () => {
    googleVerification.payload = {
      ...googleVerification.payload,
      email_verified: false,
    }

    const response = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'google-credential-value' })

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('GOOGLE_EMAIL_NOT_VERIFIED')
    await expect(prisma.user.count()).resolves.toBe(0)
  })

  it('rejects a different Google account for an already linked email', async () => {
    await request(app).post('/api/auth/google').send({ credential: 'google-credential-value' })

    googleVerification.payload = {
      ...googleVerification.payload,
      sub: 'google-user-2',
    }

    const response = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'google-credential-value' })

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('GOOGLE_ACCOUNT_MISMATCH')
  })

  it('normalises the email address for sign-up and sign-in', async () => {
    const agent = request.agent(app)
    await agent.post('/api/auth/sign-up').send({
      ...validUser,
      email: '  ADA@Example.COM ',
    })

    const user = await prisma.user.findUnique({ where: { email: validUser.email } })
    expect(user).not.toBeNull()

    await verify(agent, await latestVerificationToken())

    const response = await agent.post('/api/auth/sign-in').send({
      email: 'Ada@Example.com',
      password: validUser.password,
    })
    expect(response.status).toBe(200)
  })

  it('rejects an invalid verification token', async () => {
    const response = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: 'not-a-real-token-not-a-real-token' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_VERIFICATION_TOKEN')
  })

  it('rejects a duplicate verified account', async () => {
    const agent = request.agent(app)
    await signUpAndVerify(agent)

    const response = await request(app).post('/api/auth/sign-up').send(validUser)
    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('EMAIL_IN_USE')
  })

  it('resends verification without revealing whether an account exists', async () => {
    const agent = request.agent(app)
    await agent.post('/api/auth/sign-up').send(validUser)

    const known = await request(app)
      .post('/api/auth/resend-verification')
      .send({ email: validUser.email })
    const unknown = await request(app)
      .post('/api/auth/resend-verification')
      .send({ email: 'nobody@example.com' })

    expect(known.status).toBe(200)
    expect(unknown.status).toBe(200)
    expect(known.body).toEqual(unknown.body)
  })

  it('emails a reset link without revealing whether an account exists', async () => {
    const agent = request.agent(app)
    await signUpAndVerify(agent)
    await clearMailbox()

    const known = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: validUser.email })
    const unknown = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.com' })

    expect(known.status).toBe(200)
    expect(unknown.status).toBe(200)
    expect(known.body).toEqual(unknown.body)

    const messages = await readMailbox()
    expect(messages).toHaveLength(1)
    expect(messages[0]?.to).toBe(validUser.email)
    expect(messages[0]?.subject).toContain('Reset')
  })

  it('resets the password once with the emailed token', async () => {
    const agent = request.agent(app)
    await signUpAndVerify(agent)

    const forgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: validUser.email })
    expect(forgot.status).toBe(200)

    const token = await latestPasswordResetToken()
    const newPassword = 'difference-engine'

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: newPassword })
    expect(reset.status).toBe(200)

    const oldPassword = await request(app).post('/api/auth/sign-in').send({
      email: validUser.email,
      password: validUser.password,
    })
    expect(oldPassword.status).toBe(401)

    const newPasswordSignIn = await request(app).post('/api/auth/sign-in').send({
      email: validUser.email,
      password: newPassword,
    })
    expect(newPasswordSignIn.status).toBe(200)

    const reuse = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'another-password' })
    expect(reuse.status).toBe(400)
    expect(reuse.body.error.code).toBe('INVALID_RESET_TOKEN')
  })

  it('rejects an expired reset token', async () => {
    const agent = request.agent(app)
    await signUpAndVerify(agent)

    await request(app).post('/api/auth/forgot-password').send({ email: validUser.email })
    const token = await latestPasswordResetToken()

    await prisma.passwordResetToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1_000) },
    })

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'difference-engine' })

    expect(reset.status).toBe(400)
    expect(reset.body.error.code).toBe('INVALID_RESET_TOKEN')
  })

  it('keeps an unverified email unverified after a reset', async () => {
    const agent = request.agent(app)
    await agent.post('/api/auth/sign-up').send(validUser)

    await request(app).post('/api/auth/forgot-password').send({ email: validUser.email })
    const token = await latestPasswordResetToken()

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'difference-engine' })
    expect(reset.status).toBe(200)

    const signInResponse = await request(app).post('/api/auth/sign-in').send({
      email: validUser.email,
      password: 'difference-engine',
    })
    expect(signInResponse.status).toBe(403)
    expect(signInResponse.body.error.code).toBe('EMAIL_NOT_VERIFIED')
  })

  it('keeps existing sessions after a password reset', async () => {
    const agent = request.agent(app)
    await signUpAndVerify(agent)
    await signIn(agent)

    await request(app).post('/api/auth/forgot-password').send({ email: validUser.email })
    const token = await latestPasswordResetToken()

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'difference-engine' })
    expect(reset.status).toBe(200)

    const refreshed = await agent.post('/api/auth/refresh')
    expect(refreshed.status).toBe(200)
  })

  it('rejects a weak new password with the validation error shape', async () => {
    const response = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: 'a-valid-looking-token-value', password: 'short' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'password' })]),
    )
  })

  it('rejects a wrong password with a generic message', async () => {
    const agent = request.agent(app)
    await signUpAndVerify(agent)

    const response = await agent.post('/api/auth/sign-in').send({
      email: validUser.email,
      password: 'not-the-right-password',
    })

    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS')
  })

  it('rotates the refresh token and revokes all sessions when one is reused', async () => {
    const agent = request.agent(app)
    await signUpAndVerify(agent)
    const signInResponse = await signIn(agent)
    const firstRefresh = cookieValue(signInResponse, 'ct_refresh')

    const refreshed = await agent.post('/api/auth/refresh')
    expect(refreshed.status).toBe(200)

    const reuse = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `ct_refresh=${firstRefresh}`)
    expect(reuse.status).toBe(401)

    const afterReuse = await agent.post('/api/auth/refresh')
    expect(afterReuse.status).toBe(401)
  })

  it('revokes the refresh token on sign-out', async () => {
    const agent = request.agent(app)
    await signUpAndVerify(agent)
    const signInResponse = await signIn(agent)
    const refreshToken = cookieValue(signInResponse, 'ct_refresh')

    const signOut = await agent.post('/api/auth/sign-out')
    expect(signOut.status).toBe(200)

    const reuse = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `ct_refresh=${refreshToken}`)
    expect(reuse.status).toBe(401)
  })

  it('deletes the account and revokes its sessions', async () => {
    const agent = request.agent(app)
    await signUpAndVerify(agent)
    const signInResponse = await signIn(agent)
    const accessToken = cookieValue(signInResponse, 'ct_access')
    const refreshToken = cookieValue(signInResponse, 'ct_refresh')

    const response = await agent.post('/api/auth/delete-account').send({ email: validUser.email })

    expect(response.status).toBe(200)
    expect(response.body.data.message).toContain('deleted')
    await expect(prisma.user.findUnique({ where: { email: validUser.email } })).resolves.toBeNull()
    await expect(prisma.refreshToken.count()).resolves.toBe(0)

    const me = await request(app).get('/api/auth/me').set('Cookie', `ct_access=${accessToken}`)
    expect(me.status).toBe(401)

    const refresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `ct_refresh=${refreshToken}`)
    expect(refresh.status).toBe(401)
  })

  it('deletes a Google-only account without a password', async () => {
    const agent = request.agent(app)
    const google = await agent
      .post('/api/auth/google')
      .send({ credential: 'google-credential-value' })
    expect(google.status).toBe(200)

    const response = await agent.post('/api/auth/delete-account').send({ email: validUser.email })

    expect(response.status).toBe(200)
    await expect(prisma.user.count()).resolves.toBe(0)
  })

  it('rejects account deletion when the email does not match', async () => {
    const agent = request.agent(app)
    await signUpAndVerify(agent)
    await signIn(agent)

    const response = await agent
      .post('/api/auth/delete-account')
      .send({ email: 'someone-else@example.com' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('EMAIL_MISMATCH')
    await expect(prisma.user.count()).resolves.toBe(1)
  })

  it('requires a session to delete an account', async () => {
    const response = await request(app)
      .post('/api/auth/delete-account')
      .send({ email: validUser.email })

    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('validates request input with Zod', async () => {
    const response = await request(app).post('/api/auth/sign-up').send({
      name: '',
      email: 'not-an-email',
      password: 'short',
    })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'name' }),
        expect.objectContaining({ path: 'email' }),
        expect.objectContaining({ path: 'password' }),
      ]),
    )
  })
})
