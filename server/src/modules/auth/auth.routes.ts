import { Router } from 'express'
import { errorResponse, jsonBody, registry, successResponse } from '../../openapi/registry.js'
import { UnauthorizedError } from '../../shared/errors.js'
import { authRateLimiter } from '../../shared/rate-limit.js'
import { REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from './auth.cookies.js'
import { requireAuth, requireUser } from './auth.middleware.js'
import {
  changePasswordSchema,
  confirmEmailChangeSchema,
  currencyInputSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  googleSignInSchema,
  messageResponseSchema,
  requestEmailChangeSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  updateSettingsSchema,
  userResponseSchema,
  verifyEmailSchema,
} from './auth.schema.js'
import {
  changePassword,
  chooseCurrency,
  confirmEmailChange,
  deleteAccount,
  refreshSession,
  requestEmailChange,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  signIn,
  signInWithGoogle,
  signOut,
  signUp,
  updateSettings,
  verifyEmail,
} from './auth.service.js'

export const authRouter = Router()

authRouter.post('/sign-up', authRateLimiter, async (req, res) => {
  const input = signUpSchema.parse(req.body)
  await signUp(input)

  res.status(201).json({
    data: { message: 'Check your email to verify your account, then sign in.' },
  })
})

authRouter.post('/verify-email', async (req, res) => {
  const input = verifyEmailSchema.parse(req.body)
  await verifyEmail(input.token)

  res.json({ data: { message: 'Email verified. You can sign in now.' } })
})

authRouter.post('/resend-verification', authRateLimiter, async (req, res) => {
  const input = resendVerificationSchema.parse(req.body)
  await resendVerification(input.email)

  res.json({
    data: {
      message: 'If that email needs verification, we sent a new link.',
    },
  })
})

authRouter.post('/forgot-password', authRateLimiter, async (req, res) => {
  const input = forgotPasswordSchema.parse(req.body)
  await requestPasswordReset(input.email)

  res.json({
    data: {
      message: 'If that email has an account, we sent a password reset link.',
    },
  })
})

authRouter.post('/reset-password', authRateLimiter, async (req, res) => {
  const input = resetPasswordSchema.parse(req.body)
  await resetPassword(input)

  res.json({
    data: {
      message: 'Your password has been changed. Sign in with your new password.',
    },
  })
})

authRouter.post('/sign-in', authRateLimiter, async (req, res) => {
  const input = signInSchema.parse(req.body)
  const result = await signIn(input)

  setAuthCookies(res, result.tokens)

  res.json({ data: { user: result.user } })
})

authRouter.post('/google', authRateLimiter, async (req, res) => {
  const input = googleSignInSchema.parse(req.body)
  const result = await signInWithGoogle(input)

  setAuthCookies(res, result.tokens)

  res.json({ data: { user: result.user } })
})

authRouter.post('/refresh', async (req, res) => {
  const token: unknown = req.cookies?.[REFRESH_COOKIE]

  if (typeof token !== 'string' || token.length === 0) {
    clearAuthCookies(res)
    throw new UnauthorizedError('Your session has expired. Sign in again.', 'SESSION_EXPIRED')
  }

  try {
    const result = await refreshSession(token)
    setAuthCookies(res, result.tokens)
    res.json({ data: { user: result.user } })
  } catch (error) {
    clearAuthCookies(res)
    throw error
  }
})

authRouter.post('/sign-out', async (req, res) => {
  const token: unknown = req.cookies?.[REFRESH_COOKIE]
  await signOut(typeof token === 'string' ? token : undefined)

  clearAuthCookies(res)
  res.json({ data: { message: 'Signed out.' } })
})

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ data: { user: requireUser(req) } })
})

authRouter.patch('/settings', requireAuth, async (req, res) => {
  const input = updateSettingsSchema.parse(req.body)
  const user = await updateSettings(requireUser(req).id, input)

  res.json({ data: { user } })
})

authRouter.put('/currency', requireAuth, authRateLimiter, async (req, res) => {
  const input = currencyInputSchema.parse(req.body)
  const user = await chooseCurrency(requireUser(req).id, input)

  res.json({ data: { user } })
})

authRouter.post('/change-password', requireAuth, authRateLimiter, async (req, res) => {
  const input = changePasswordSchema.parse(req.body)
  await changePassword(requireUser(req).id, input)

  res.json({ data: { message: 'Your password has been changed.' } })
})

authRouter.post('/email-change', requireAuth, authRateLimiter, async (req, res) => {
  const input = requestEmailChangeSchema.parse(req.body)
  await requestEmailChange(requireUser(req).id, input)

  res.json({
    data: {
      message: 'Check the new email address for a link to confirm the change.',
    },
  })
})

authRouter.post('/email-change/confirm', async (req, res) => {
  const input = confirmEmailChangeSchema.parse(req.body)
  const user = await confirmEmailChange(input)

  res.json({ data: { user } })
})

authRouter.post('/delete-account', requireAuth, authRateLimiter, async (req, res) => {
  const input = deleteAccountSchema.parse(req.body)
  await deleteAccount(requireUser(req), input)

  clearAuthCookies(res)
  res.json({ data: { message: 'Your account has been deleted.' } })
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/sign-up',
  tags: ['Auth'],
  summary: 'Create an email/password account and send a verification email',
  request: { body: jsonBody(signUpSchema) },
  responses: {
    201: successResponse('Account created', messageResponseSchema),
    400: errorResponse('Validation failed'),
    409: errorResponse('An account with this email already exists'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/verify-email',
  tags: ['Auth'],
  summary: 'Verify an email address with the token from the email link',
  request: { body: jsonBody(verifyEmailSchema) },
  responses: {
    200: successResponse('Email verified', messageResponseSchema),
    400: errorResponse('The token is invalid or expired'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/resend-verification',
  tags: ['Auth'],
  summary: 'Send a new verification email',
  request: { body: jsonBody(resendVerificationSchema) },
  responses: {
    200: successResponse('Request accepted', messageResponseSchema),
    400: errorResponse('Validation failed'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/forgot-password',
  tags: ['Auth'],
  summary: 'Email a password reset link when the account exists',
  request: { body: jsonBody(forgotPasswordSchema) },
  responses: {
    200: successResponse('Request accepted', messageResponseSchema),
    400: errorResponse('Validation failed'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/reset-password',
  tags: ['Auth'],
  summary: 'Choose a new password with the token from the email link',
  request: { body: jsonBody(resetPasswordSchema) },
  responses: {
    200: successResponse('Password changed', messageResponseSchema),
    400: errorResponse('The token is invalid, expired, or the input failed validation'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/sign-in',
  tags: ['Auth'],
  summary: 'Sign in with email and password',
  request: { body: jsonBody(signInSchema) },
  responses: {
    200: successResponse('Signed in; auth cookies are set', userResponseSchema),
    400: errorResponse('Validation failed'),
    401: errorResponse('Email or password is incorrect'),
    403: errorResponse('The email is not verified'),
    429: errorResponse('Too many attempts'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/google',
  tags: ['Auth'],
  summary: 'Sign in or sign up with a Google ID token',
  request: { body: jsonBody(googleSignInSchema) },
  responses: {
    200: successResponse('Signed in; auth cookies are set', userResponseSchema),
    400: errorResponse('Validation failed'),
    401: errorResponse('The Google credential is invalid or expired'),
    403: errorResponse('Google has not verified the email address'),
    409: errorResponse('The email is linked to a different Google account'),
    503: errorResponse('Google sign-in is not configured'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/refresh',
  tags: ['Auth'],
  summary: 'Rotate the refresh token and set a new access token',
  security: [{ refreshCookie: [] }],
  responses: {
    200: successResponse('Session refreshed', userResponseSchema),
    401: errorResponse('The refresh token is missing, expired, or revoked'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/sign-out',
  tags: ['Auth'],
  summary: 'Revoke the current refresh token and clear auth cookies',
  security: [{ refreshCookie: [] }],
  responses: {
    200: successResponse('Signed out', messageResponseSchema),
  },
})

registry.registerPath({
  method: 'get',
  path: '/api/auth/me',
  tags: ['Auth'],
  summary: 'Return the signed-in user',
  security: [{ cookieAuth: [] }],
  responses: {
    200: successResponse('The signed-in user', userResponseSchema),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'patch',
  path: '/api/auth/settings',
  tags: ['Auth'],
  summary: 'Update the profile, theme, and AI privacy preferences',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(updateSettingsSchema) },
  responses: {
    200: successResponse('The updated user', userResponseSchema),
    400: errorResponse('Validation failed'),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'put',
  path: '/api/auth/currency',
  tags: ['Auth'],
  summary: 'Choose the account currency once',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(currencyInputSchema) },
  responses: {
    200: successResponse('The updated user', userResponseSchema),
    400: errorResponse('The currency is not supported'),
    401: errorResponse('Not signed in or the access token expired'),
    409: errorResponse('The currency has already been chosen'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/change-password',
  tags: ['Auth'],
  summary: 'Change the password for the signed-in account',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(changePasswordSchema) },
  responses: {
    200: successResponse('Password changed', messageResponseSchema),
    400: errorResponse('The current password is missing, incorrect, or validation failed'),
    401: errorResponse('Not signed in or the access token expired'),
    429: errorResponse('Too many attempts'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/email-change',
  tags: ['Auth'],
  summary: 'Send a verification link to a new email address',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(requestEmailChangeSchema) },
  responses: {
    200: successResponse('Verification email requested', messageResponseSchema),
    400: errorResponse('The new email is unchanged, the password is wrong, or validation failed'),
    401: errorResponse('Not signed in or the access token expired'),
    409: errorResponse('An account with the new email already exists'),
    429: errorResponse('Too many attempts'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/email-change/confirm',
  tags: ['Auth'],
  summary: 'Confirm a new email address with the token from the verification link',
  request: { body: jsonBody(confirmEmailChangeSchema) },
  responses: {
    200: successResponse('Email changed', userResponseSchema),
    400: errorResponse('The token is invalid or expired'),
    409: errorResponse('An account with the new email already exists'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/auth/delete-account',
  tags: ['Auth'],
  summary: 'Permanently delete the signed-in account and all of its data',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(deleteAccountSchema) },
  responses: {
    200: successResponse('Account deleted; auth cookies are cleared', messageResponseSchema),
    400: errorResponse('The confirmation email does not match or validation failed'),
    401: errorResponse('Not signed in or the access token expired'),
    429: errorResponse('Too many attempts'),
  },
})
