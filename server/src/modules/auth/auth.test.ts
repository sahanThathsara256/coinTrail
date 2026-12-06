import bcrypt from 'bcryptjs'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app.js'
import { prisma } from '../../shared/prisma.js'
import { hasTestDatabase, resetDatabase } from '../../test/db.js'
import { clearMailbox, latestVerificationToken, readMailbox } from '../../test/mailbox.js'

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
