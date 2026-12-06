import type {
  GetApiAuthMeResponse,
  PostApiAuthResendVerificationResponse,
  PostApiAuthSignInResponse,
  PostApiAuthSignOutResponse,
  PostApiAuthSignUpResponse,
  PostApiAuthVerifyEmailResponse,
  ResendVerificationInput,
  SignInInput,
  SignUpInput,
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

export function signOut(): Promise<PostApiAuthSignOutResponse> {
  return apiRequest('/api/auth/sign-out', {
    method: 'POST',
    refreshOnUnauthorized: false,
  })
}
