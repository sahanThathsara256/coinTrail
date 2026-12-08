import { z } from '../../openapi/zod.js'
import { budgetAlertPreferenceSchema } from '../budgets/budgets.schema.js'

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.').max(254))

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use 72 characters or fewer.')

export const nameSchema = z
  .string()
  .trim()
  .min(1, 'Enter your name.')
  .max(80, 'Use 80 characters or fewer.')

export const signUpSchema = z
  .object({
    name: nameSchema,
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

export const themePreferenceSchema = z.enum(['SYSTEM', 'LIGHT', 'DARK']).openapi('ThemePreference')

function isSupportedCurrency(value: string): boolean {
  if (!/^[A-Z]{3}$/.test(value)) {
    return false
  }

  try {
    new Intl.NumberFormat('en-US', { style: 'currency', currency: value })
    return true
  } catch {
    return false
  }
}

export const currencyInputSchema = z
  .object({
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .refine(isSupportedCurrency, 'Choose a supported currency.'),
  })
  .openapi('CurrencyInput')

export const updateSettingsSchema = z
  .object({
    name: nameSchema.optional(),
    themePreference: themePreferenceSchema.optional(),
    aiEnabled: z.boolean().optional(),
    receiptScanningEnabled: z.boolean().optional(),
    chatInsightsEnabled: z.boolean().optional(),
    budgetAlertPreference: budgetAlertPreferenceSchema.optional(),
  })
  .refine((input) => Object.values(input).some((value) => value !== undefined), {
    message: 'Choose at least one setting to update.',
  })
  .openapi('UpdateSettingsInput')

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().max(72).optional(),
    newPassword: passwordSchema,
  })
  .openapi('ChangePasswordInput')

export const requestEmailChangeSchema = z
  .object({
    newEmail: emailSchema,
    currentPassword: z.string().max(72).optional(),
  })
  .openapi('RequestEmailChangeInput')

export const confirmEmailChangeSchema = z
  .object({
    token: z.string().min(20, 'This verification link is not valid.').max(200),
  })
  .openapi('ConfirmEmailChangeInput')

export const publicUserSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    currency: z.string(),
    currencyChosenAt: z.iso.datetime().nullable(),
    themePreference: themePreferenceSchema,
    aiEnabled: z.boolean(),
    receiptScanningEnabled: z.boolean(),
    chatInsightsEnabled: z.boolean(),
    budgetAlertPreference: budgetAlertPreferenceSchema,
    hasPassword: z.boolean(),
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
export type CurrencyInput = z.infer<typeof currencyInputSchema>
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
export type RequestEmailChangeInput = z.infer<typeof requestEmailChangeSchema>
export type ConfirmEmailChangeInput = z.infer<typeof confirmEmailChangeSchema>
export type PublicUser = z.infer<typeof publicUserSchema>
