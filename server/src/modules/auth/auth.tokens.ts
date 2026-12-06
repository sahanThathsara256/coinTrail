import { SignJWT, jwtVerify } from 'jose'
import { config } from '../../shared/config.js'

const secret = new TextEncoder().encode(config.authSecret)

export async function signAccessToken(userId: string): Promise<string> {
  return new SignJWT({ type: 'access' })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(config.accessTokenTtl)
    .sign(secret)
}

export async function verifyAccessToken(token: string): Promise<string> {
  const { payload } = await jwtVerify(token, secret, {
    algorithms: ['HS256'],
    typ: 'JWT',
  })

  if (payload.type !== 'access' || typeof payload.sub !== 'string') {
    throw new Error('Invalid access token payload.')
  }

  return payload.sub
}
