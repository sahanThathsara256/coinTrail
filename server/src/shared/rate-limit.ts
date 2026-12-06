import { rateLimit } from 'express-rate-limit'
import { config } from './config.js'

const sharedOptions = {
  windowMs: config.rateLimitWindowMs,
  standardHeaders: 'draft-8' as const,
  legacyHeaders: false,
  skip: () => config.isTest,
}

export const apiRateLimiter = rateLimit({
  ...sharedOptions,
  limit: config.rateLimitMax,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Try again in a little while.',
    },
  },
})

export const authRateLimiter = rateLimit({
  ...sharedOptions,
  limit: config.loginRateLimitMax,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many sign-in attempts. Try again in a little while.',
    },
  },
})
