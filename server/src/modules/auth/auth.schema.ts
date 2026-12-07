import { z } from '../../openapi/zod.js'

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.').max(254))

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use 72 characters or fewer.')

export const signUpSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter your name.').max(80, 'Use 80 characters or fewer.'),
    email: emailSchema,
    password: passwordSchema,
  })
  .openapi('SignUpInput')

export const signInSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'Enter your password.').max(72),
  })
  .openapi('SignInInput')

export const verifyEmailSchema = z
  .object({
    token: z.string().min(20, 'This verification link is not valid.').max(200),
  })
  .openapi('VerifyEmailInput')

export const resendVerificationSchema = z
  .object({
    email: emailSchema,
  })
  .openapi('ResendVerificationInput')

export const forgotPasswordSchema = z
  .object({
    email: emailSchema,
  })
  .openapi('ForgotPasswordInput')

export const resetPasswordSchema = z
  .object({
    token: z.string().min(20, 'This reset link is not valid.').max(200),
    password: passwordSchema,
  })
  .openapi('ResetPasswordInput')

export const googleSignInSchema = z
  .object({
    credential: z.string().min(20, 'Google sign-in failed. Try again.').max(8000),
  })
  .openapi('GoogleSignInInput')

export const deleteAccountSchema = z
  .object({
    email: emailSchema,
  })
  .openapi('DeleteAccountInput')

export const publicUserSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    emailVerifiedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
  })
  .openapi('User')

export const userResponseSchema = z
  .object({
    user: publicUserSchema,
  })
  .openapi('UserResponse')

export const messageResponseSchema = z
  .object({
    message: z.string(),
  })
  .openapi('MessageResponse')

export type SignUpInput = z.infer<typeof signUpSchema>
export type SignInInput = z.infer<typeof signInSchema>
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type GoogleSignInInput = z.infer<typeof googleSignInSchema>
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>
export type PublicUser = z.infer<typeof publicUserSchema>
