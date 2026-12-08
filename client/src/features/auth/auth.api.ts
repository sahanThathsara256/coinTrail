import type {
  ChangePasswordInput,
  ConfirmEmailChangeInput,
  CurrencyInput,
  DeleteAccountInput,
  ForgotPasswordInput,
  GetApiAuthMeResponse,
  GoogleSignInInput,
  PatchApiAuthSettingsResponse,
  PostApiAuthChangePasswordResponse,
  PostApiAuthDeleteAccountResponse,
  PostApiAuthEmailChangeConfirmResponse,
  PostApiAuthEmailChangeResponse,
  PostApiAuthForgotPasswordResponse,
  PostApiAuthGoogleResponse,
  PostApiAuthResendVerificationResponse,
  PostApiAuthResetPasswordResponse,
  PostApiAuthSignInResponse,
  PostApiAuthSignOutResponse,
  PostApiAuthSignUpResponse,
  PostApiAuthVerifyEmailResponse,
  PutApiAuthCurrencyResponse,
  RequestEmailChangeInput,
  ResendVerificationInput,
  ResetPasswordInput,
  SignInInput,
  SignUpInput,
  UpdateSettingsInput,
  VerifyEmailInput,
} from '../../api/generated'
import { apiRequest } from '../../shared/api'

export function getSession(signal?: AbortSignal): Promise<GetApiAuthMeResponse> {
  return apiRequest('/api/auth/me', { signal })
}

export function signIn(input: SignInInput): Promise<PostApiAuthSignInResponse> {
  return apiRequest('/api/auth/sign-in', {
    method: 'POST',
    body: input,
    refreshOnUnauthorized: false,
  })
}

export function googleSignIn(input: GoogleSignInInput): Promise<PostApiAuthGoogleResponse> {
  return apiRequest('/api/auth/google', {
    method: 'POST',
    body: input,
    refreshOnUnauthorized: false,
  })
}

export function signUp(input: SignUpInput): Promise<PostApiAuthSignUpResponse> {
  return apiRequest('/api/auth/sign-up', {
    method: 'POST',
    body: input,
    refreshOnUnauthorized: false,
  })
}

export function verifyEmail(input: VerifyEmailInput): Promise<PostApiAuthVerifyEmailResponse> {
  return apiRequest('/api/auth/verify-email', {
    method: 'POST',
    body: input,
    refreshOnUnauthorized: false,
  })
}

export function resendVerification(
  input: ResendVerificationInput,
): Promise<PostApiAuthResendVerificationResponse> {
  return apiRequest('/api/auth/resend-verification', {
    method: 'POST',
    body: input,
    refreshOnUnauthorized: false,
  })
}

export function forgotPassword(
  input: ForgotPasswordInput,
): Promise<PostApiAuthForgotPasswordResponse> {
  return apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: input,
    refreshOnUnauthorized: false,
  })
}

export function resetPassword(
  input: ResetPasswordInput,
): Promise<PostApiAuthResetPasswordResponse> {
  return apiRequest('/api/auth/reset-password', {
    method: 'POST',
    body: input,
    refreshOnUnauthorized: false,
  })
}

export function signOut(): Promise<PostApiAuthSignOutResponse> {
  return apiRequest('/api/auth/sign-out', {
    method: 'POST',
    refreshOnUnauthorized: false,
  })
}

export function deleteAccount(
  input: DeleteAccountInput,
): Promise<PostApiAuthDeleteAccountResponse> {
  return apiRequest('/api/auth/delete-account', {
    method: 'POST',
    body: input,
    refreshOnUnauthorized: false,
  })
}

export function updateSettings(input: UpdateSettingsInput): Promise<PatchApiAuthSettingsResponse> {
  return apiRequest('/api/auth/settings', { method: 'PATCH', body: input })
}

export function chooseCurrency(input: CurrencyInput): Promise<PutApiAuthCurrencyResponse> {
  return apiRequest('/api/auth/currency', { method: 'PUT', body: input })
}

export function changePassword(
  input: ChangePasswordInput,
): Promise<PostApiAuthChangePasswordResponse> {
  return apiRequest('/api/auth/change-password', { method: 'POST', body: input })
}

export function requestEmailChange(
  input: RequestEmailChangeInput,
): Promise<PostApiAuthEmailChangeResponse> {
  return apiRequest('/api/auth/email-change', { method: 'POST', body: input })
}

export function confirmEmailChange(
  input: ConfirmEmailChangeInput,
): Promise<PostApiAuthEmailChangeConfirmResponse> {
  return apiRequest('/api/auth/email-change/confirm', {
    method: 'POST',
    body: input,
    refreshOnUnauthorized: false,
  })
}
