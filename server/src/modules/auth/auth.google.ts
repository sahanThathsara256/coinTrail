import { OAuth2Client } from 'google-auth-library'
import { z } from 'zod'
import { config } from '../../shared/config.js'
import { ServiceUnavailableError, UnauthorizedError } from '../../shared/errors.js'

const googlePayloadSchema = z.object({
  sub: z.string().min(1),
  email: z.email().max(254),
  email_verified: z.boolean().optional(),
  name: z.string().trim().max(200).optional(),
})

export interface GoogleProfile {
  googleId: string
  email: string
  name: string
  emailVerified: boolean
}

export async function verifyGoogleCredential(credential: string): Promise<GoogleProfile> {
  if (!config.googleClientId) {
    throw new ServiceUnavailableError('Google sign-in is not configured.', 'GOOGLE_NOT_CONFIGURED')
  }

  let payload: unknown

  try {
    const client = new OAuth2Client(config.googleClientId)
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: config.googleClientId,
    })
    payload = ticket.getPayload()
  } catch {
    throw new UnauthorizedError(
      'Google sign-in could not be verified. Try again.',
      'INVALID_GOOGLE_TOKEN',
    )
  }

  const parsed = googlePayloadSchema.safeParse(payload)

  if (!parsed.success) {
    throw new UnauthorizedError(
      'Google sign-in could not be verified. Try again.',
      'INVALID_GOOGLE_TOKEN',
    )
  }

  const email = parsed.data.email.trim().toLowerCase()
  const name = parsed.data.name?.trim().slice(0, 80) || email.split('@')[0] || 'CoinTrail user'

  return {
    googleId: parsed.data.sub,
    email,
    name,
    emailVerified: parsed.data.email_verified === true,
  }
}
