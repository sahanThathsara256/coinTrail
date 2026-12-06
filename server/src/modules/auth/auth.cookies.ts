import type { CookieOptions, Response } from 'express'
import { config } from '../../shared/config.js'

export const ACCESS_COOKIE = 'ct_access'
export const REFRESH_COOKIE = 'ct_refresh'

function baseCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
  }
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  refreshExpiresAt: Date
}

export function setAuthCookies(res: Response, tokens: AuthTokens): void {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...baseCookieOptions(),
    path: '/',
    maxAge: config.accessTokenTtlMs,
  })

  res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...baseCookieOptions(),
    path: '/api/auth',
    expires: tokens.refreshExpiresAt,
  })
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, { ...baseCookieOptions(), path: '/' })
  res.clearCookie(REFRESH_COOKIE, { ...baseCookieOptions(), path: '/api/auth' })
}
