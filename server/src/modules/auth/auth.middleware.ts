import type { NextFunction, Request, Response } from 'express'
import { UnauthorizedError } from '../../shared/errors.js'
import { ACCESS_COOKIE } from './auth.cookies.js'
import type { PublicUser } from './auth.schema.js'
import { findUserById } from './auth.service.js'
import { verifyAccessToken } from './auth.tokens.js'

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token: unknown = req.cookies?.[ACCESS_COOKIE]

    if (typeof token !== 'string' || token.length === 0) {
      throw new UnauthorizedError('Sign in to continue.', 'UNAUTHENTICATED')
    }

    const userId = await verifyAccessToken(token).catch(() => {
      throw new UnauthorizedError('Your session has expired. Sign in again.', 'SESSION_EXPIRED')
    })

    const user = await findUserById(userId)

    if (!user) {
      throw new UnauthorizedError('Your session has expired. Sign in again.', 'SESSION_EXPIRED')
    }

    req.user = user
    next()
  } catch (error) {
    next(error)
  }
}

export function requireUser(req: Request): PublicUser {
  if (!req.user) {
    throw new UnauthorizedError('Sign in to continue.', 'UNAUTHENTICATED')
  }

  return req.user
}
