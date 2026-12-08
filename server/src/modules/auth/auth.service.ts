import { createHash, randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import type { User } from '../../generated/prisma/client.js'
import { config } from '../../shared/config.js'
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from '../../shared/errors.js'
import { logger } from '../../shared/logger.js'
import { prisma } from '../../shared/prisma.js'
import type { AuthTokens } from './auth.cookies.js'
import { verifyGoogleCredential } from './auth.google.js'
import {
  sendEmailChangeEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from './auth.mailer.js'
import type {
  ChangePasswordInput,
  ConfirmEmailChangeInput,
  CurrencyInput,
  DeleteAccountInput,
  GoogleSignInInput,
  PublicUser,
  RequestEmailChangeInput,
  ResetPasswordInput,
  SignInInput,
  SignUpInput,
  UpdateSettingsInput,
} from './auth.schema.js'
import { signAccessToken } from './auth.tokens.js'

const VERIFICATION_FAILED = 'This verification link is invalid or has expired.'
const RESET_FAILED = 'This reset link is invalid or has expired.'
const EMAIL_CHANGE_FAILED = 'This email change link is invalid or has expired.'

let dummyPasswordHash: string | undefined

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function newToken(): string {
  return randomBytes(48).toString('base64url')
}

async function getDummyPasswordHash(): Promise<string> {
  dummyPasswordHash ??= await bcrypt.hash('cointrail-not-a-real-password', config.bcryptRounds)
  return dummyPasswordHash
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    currency: user.currency,
    currencyChosenAt: user.currencyChosenAt?.toISOString() ?? null,
    themePreference: user.themePreference,
    aiEnabled: user.aiEnabled,
    receiptScanningEnabled: user.receiptScanningEnabled,
    chatInsightsEnabled: user.chatInsightsEnabled,
    budgetAlertPreference: user.budgetAlertPreference,
    hasPassword: Boolean(user.passwordHash),
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  }
}

async function issueVerificationEmail(user: User): Promise<void> {
  const token = newToken()
  const expiresAt = new Date(Date.now() + config.verificationTokenTtlMs)

  await prisma.$transaction([
    prisma.emailVerificationToken.deleteMany({ where: { userId: user.id } }),
    prisma.emailVerificationToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt },
    }),
  ])

  try {
    await sendVerificationEmail({ to: user.email, name: user.name, token })
  } catch (error) {
    logger.error({ err: error, userId: user.id }, 'Could not send the verification email')
  }
}

export async function signUp(input: SignUpInput): Promise<void> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } })

  if (existing) {
    if (existing.emailVerifiedAt) {
      throw new ConflictError('An account with this email already exists.', 'EMAIL_IN_USE')
    }

    await issueVerificationEmail(existing)
    return
  }

  const passwordHash = await bcrypt.hash(input.password, config.bcryptRounds)
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
    },
  })

  await issueVerificationEmail(user)
}

export async function resendVerification(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } })

  if (!user || user.emailVerifiedAt) {
    return
  }

  await issueVerificationEmail(user)
}

export async function verifyEmail(token: string): Promise<void> {
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash: hashToken(token) },
  })

  if (!record) {
    throw new BadRequestError(VERIFICATION_FAILED, 'INVALID_VERIFICATION_TOKEN')
  }

  if (record.expiresAt.getTime() <= Date.now()) {
    await prisma.emailVerificationToken.delete({ where: { id: record.id } })
    throw new BadRequestError(VERIFICATION_FAILED, 'INVALID_VERIFICATION_TOKEN')
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.emailVerificationToken.deleteMany({ where: { userId: record.userId } }),
  ])
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } })

  if (!user) {
    return
  }

  const token = newToken()
  const expiresAt = new Date(Date.now() + config.passwordResetTokenTtlMs)

  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt },
    }),
  ])

  try {
    await sendPasswordResetEmail({ to: user.email, name: user.name, token })
  } catch (error) {
    logger.error({ err: error, userId: user.id }, 'Could not send the password reset email')
  }
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(input.token) },
  })

  if (!record) {
    throw new BadRequestError(RESET_FAILED, 'INVALID_RESET_TOKEN')
  }

  if (record.expiresAt.getTime() <= Date.now()) {
    await prisma.passwordResetToken.delete({ where: { id: record.id } })
    throw new BadRequestError(RESET_FAILED, 'INVALID_RESET_TOKEN')
  }

  const passwordHash = await bcrypt.hash(input.password, config.bcryptRounds)

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.deleteMany({ where: { userId: record.userId } }),
  ])
}

async function createSession(user: User): Promise<AuthTokens> {
  const accessToken = await signAccessToken(user.id)
  const refreshToken = newToken()
  const refreshExpiresAt = new Date(Date.now() + config.refreshTokenTtlMs)

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshExpiresAt,
    },
  })

  return { accessToken, refreshToken, refreshExpiresAt }
}

export interface SignInResult {
  user: PublicUser
  tokens: AuthTokens
}

export async function signIn(input: SignInInput): Promise<SignInResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } })
  const passwordHash = user?.passwordHash ?? (await getDummyPasswordHash())
  const passwordMatches = await bcrypt.compare(input.password, passwordHash)

  if (!user || !passwordMatches) {
    throw new UnauthorizedError('Email or password is incorrect.', 'INVALID_CREDENTIALS')
  }

  if (!user.emailVerifiedAt) {
    throw new ForbiddenError('Verify your email before signing in.', 'EMAIL_NOT_VERIFIED')
  }

  return { user: toPublicUser(user), tokens: await createSession(user) }
}

export async function signInWithGoogle(input: GoogleSignInInput): Promise<SignInResult> {
  const profile = await verifyGoogleCredential(input.credential)

  if (!profile.emailVerified) {
    throw new ForbiddenError(
      'Google has not verified this email address.',
      'GOOGLE_EMAIL_NOT_VERIFIED',
    )
  }

  const byGoogleId = await prisma.user.findUnique({ where: { googleId: profile.googleId } })

  if (byGoogleId) {
    const user = byGoogleId.emailVerifiedAt
      ? byGoogleId
      : await prisma.user.update({
          where: { id: byGoogleId.id },
          data: { emailVerifiedAt: new Date() },
        })

    return { user: toPublicUser(user), tokens: await createSession(user) }
  }

  const byEmail = await prisma.user.findUnique({ where: { email: profile.email } })

  if (byEmail) {
    if (byEmail.googleId && byEmail.googleId !== profile.googleId) {
      throw new ConflictError(
        'This email is linked to a different Google account.',
        'GOOGLE_ACCOUNT_MISMATCH',
      )
    }

    const user = await prisma.user.update({
      where: { id: byEmail.id },
      data: {
        googleId: profile.googleId,
        emailVerifiedAt: byEmail.emailVerifiedAt ?? new Date(),
      },
    })

    return { user: toPublicUser(user), tokens: await createSession(user) }
  }

  const user = await prisma.user.create({
    data: {
      name: profile.name,
      email: profile.email,
      googleId: profile.googleId,
      emailVerifiedAt: new Date(),
    },
  })

  return { user: toPublicUser(user), tokens: await createSession(user) }
}

async function revokeAllSessions(userId: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  })
}

export async function refreshSession(refreshToken: string): Promise<SignInResult> {
  const record = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(refreshToken) },
    include: { user: true },
  })

  if (!record) {
    throw new UnauthorizedError('Your session has expired. Sign in again.', 'SESSION_EXPIRED')
  }

  if (record.revokedAt) {
    await revokeAllSessions(record.userId)
    throw new UnauthorizedError('Your session has expired. Sign in again.', 'SESSION_EXPIRED')
  }

  if (record.expiresAt.getTime() <= Date.now()) {
    await prisma.refreshToken.delete({ where: { id: record.id } })
    throw new UnauthorizedError('Your session has expired. Sign in again.', 'SESSION_EXPIRED')
  }

  if (!record.user.emailVerifiedAt) {
    await revokeAllSessions(record.userId)
    throw new ForbiddenError('Verify your email before signing in.', 'EMAIL_NOT_VERIFIED')
  }

  const tokens = await createSession(record.user)

  await prisma.refreshToken.update({
    where: { id: record.id },
    data: { revokedAt: new Date() },
  })

  return { user: toPublicUser(record.user), tokens }
}

export async function signOut(refreshToken: string | undefined): Promise<void> {
  if (!refreshToken) {
    return
  }

  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  })
}

export async function findUserById(userId: string): Promise<PublicUser | null> {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  return user ? toPublicUser(user) : null
}

async function verifyCurrentPassword(userId: string, password: string): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })

  if (!user.passwordHash) {
    return
  }

  if (!password) {
    throw new BadRequestError(
      'Enter your current password to continue.',
      'CURRENT_PASSWORD_REQUIRED',
    )
  }

  const matches = await bcrypt.compare(password, user.passwordHash)

  if (!matches) {
    throw new BadRequestError('Your current password is incorrect.', 'INVALID_PASSWORD')
  }
}

export async function updateSettings(
  userId: string,
  input: UpdateSettingsInput,
): Promise<PublicUser> {
  const user = await prisma.user.update({
    where: { id: userId },
    data: input,
  })

  return toPublicUser(user)
}

export async function chooseCurrency(userId: string, input: CurrencyInput): Promise<PublicUser> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })

  if (user.currencyChosenAt) {
    throw new ConflictError(
      'Your currency is already set and cannot be changed.',
      'CURRENCY_ALREADY_SET',
    )
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { currency: input.currency, currencyChosenAt: new Date() },
  })

  return toPublicUser(updated)
}

export async function changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })

  if (user.passwordHash) {
    await verifyCurrentPassword(userId, input.currentPassword ?? '')
  }

  const passwordHash = await bcrypt.hash(input.newPassword, config.bcryptRounds)
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } })
}

export async function requestEmailChange(
  userId: string,
  input: RequestEmailChangeInput,
): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })

  if (user.email === input.newEmail) {
    throw new BadRequestError('Enter a different email address.', 'EMAIL_UNCHANGED')
  }

  await verifyCurrentPassword(userId, input.currentPassword ?? '')

  const existing = await prisma.user.findUnique({ where: { email: input.newEmail } })

  if (existing) {
    throw new ConflictError('An account with this email already exists.', 'EMAIL_IN_USE')
  }

  const token = newToken()
  const expiresAt = new Date(Date.now() + config.emailChangeTokenTtlMs)

  await prisma.$transaction([
    prisma.emailChangeToken.deleteMany({ where: { userId } }),
    prisma.emailChangeToken.create({
      data: {
        userId,
        newEmail: input.newEmail,
        tokenHash: hashToken(token),
        expiresAt,
      },
    }),
  ])

  try {
    await sendEmailChangeEmail({ to: input.newEmail, name: user.name, token })
  } catch (error) {
    logger.error({ err: error, userId }, 'Could not send the email change verification email')
  }
}

export async function confirmEmailChange(input: ConfirmEmailChangeInput): Promise<PublicUser> {
  const record = await prisma.emailChangeToken.findUnique({
    where: { tokenHash: hashToken(input.token) },
  })

  if (!record) {
    throw new BadRequestError(EMAIL_CHANGE_FAILED, 'INVALID_EMAIL_CHANGE_TOKEN')
  }

  if (record.expiresAt.getTime() <= Date.now()) {
    await prisma.emailChangeToken.delete({ where: { id: record.id } })
    throw new BadRequestError(EMAIL_CHANGE_FAILED, 'INVALID_EMAIL_CHANGE_TOKEN')
  }

  const existing = await prisma.user.findUnique({ where: { email: record.newEmail } })

  if (existing && existing.id !== record.userId) {
    await prisma.emailChangeToken.delete({ where: { id: record.id } })
    throw new ConflictError('An account with this email already exists.', 'EMAIL_IN_USE')
  }

  const user = await prisma.user.update({
    where: { id: record.userId },
    data: { email: record.newEmail, emailVerifiedAt: new Date() },
  })

  await prisma.emailChangeToken.deleteMany({ where: { userId: record.userId } })

  return toPublicUser(user)
}

export async function deleteAccount(user: PublicUser, input: DeleteAccountInput): Promise<void> {
  if (user.email !== input.email) {
    throw new BadRequestError(
      'Type the email address for this account to confirm.',
      'EMAIL_MISMATCH',
    )
  }

  // Every user-owned row cascades from the user, so this also revokes all sessions.
  await prisma.user.delete({ where: { id: user.id } })
}
