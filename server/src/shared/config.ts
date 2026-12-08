import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'

const envFile = resolve(process.cwd(), '.env')
if (existsSync(envFile)) {
  process.loadEnvFile(envFile)
}

const durationSchema = z
  .string()
  .trim()
  .regex(/^\d+(ms|s|m|h|d)$/, 'Use a duration such as 15m, 7d, or 3600s.')

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required.'),
  CLIENT_ORIGIN: z.url().default('http://localhost:5173'),
  AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must be at least 32 characters.'),
  ACCESS_TOKEN_TTL: durationSchema.default('15m'),
  REFRESH_TOKEN_TTL: durationSchema.default('7d'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  VERIFICATION_TOKEN_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  PASSWORD_RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(60),
  EMAIL_CHANGE_TOKEN_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(60),
  RESEND_API_KEY: z.string().trim().default(''),
  EMAIL_FROM: z.string().trim().default('CoinTrail <onboarding@resend.dev>'),
  DEV_MAIL_DIR: z.string().trim().default('.dev-mail'),
  GOOGLE_CLIENT_ID: z.string().trim().default(''),
  GEMINI_API_KEY: z.string().trim().default(''),
  GROQ_API_KEY: z.string().trim().default(''),
  MISTRAL_API_KEY: z.string().trim().default(''),
  OPENROUTER_API_KEY: z.string().trim().default(''),
  GEMINI_MODEL: z.string().trim().default('gemini-2.5-flash'),
  GROQ_MODEL: z.string().trim().default('llama-3.3-70b-versatile'),
  MISTRAL_MODEL: z.string().trim().default('mistral-small-latest'),
  OPENROUTER_MODEL: z.string().trim().default('meta-llama/llama-3.3-70b-instruct:free'),
  AI_DAILY_REQUEST_LIMIT: z.coerce.number().int().min(1).default(50),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).default(20_000),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900_000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
  LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  const problems = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n')
  throw new Error(`Invalid environment configuration:\n${problems}`)
}

export function parseDurationMs(value: string): number {
  const match = /^(\d+)(ms|s|m|h|d)$/.exec(value)
  const amountText = match?.[1]
  const unit = match?.[2]

  if (!amountText || !unit) {
    throw new Error(`Invalid duration: ${value}`)
  }

  const amount = Number(amountText)
  const factors: Record<string, number> = {
    ms: 1,
    s: 1000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
  }

  return amount * (factors[unit] ?? 1)
}

export const config = {
  nodeEnv: parsed.data.NODE_ENV,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  port: parsed.data.PORT,
  databaseUrl: parsed.data.DATABASE_URL,
  clientOrigin: parsed.data.CLIENT_ORIGIN,
  authSecret: parsed.data.AUTH_SECRET,
  accessTokenTtl: parsed.data.ACCESS_TOKEN_TTL,
  accessTokenTtlMs: parseDurationMs(parsed.data.ACCESS_TOKEN_TTL),
  refreshTokenTtlMs: parseDurationMs(parsed.data.REFRESH_TOKEN_TTL),
  bcryptRounds: parsed.data.BCRYPT_ROUNDS,
  verificationTokenTtlMs: parsed.data.VERIFICATION_TOKEN_TTL_HOURS * 3_600_000,
  passwordResetTokenTtlMs: parsed.data.PASSWORD_RESET_TOKEN_TTL_MINUTES * 60_000,
  emailChangeTokenTtlMs: parsed.data.EMAIL_CHANGE_TOKEN_TTL_MINUTES * 60_000,
  resendApiKey: parsed.data.RESEND_API_KEY,
  emailFrom: parsed.data.EMAIL_FROM,
  devMailDir: parsed.data.DEV_MAIL_DIR,
  googleClientId: parsed.data.GOOGLE_CLIENT_ID,
  geminiApiKey: parsed.data.GEMINI_API_KEY,
  groqApiKey: parsed.data.GROQ_API_KEY,
  mistralApiKey: parsed.data.MISTRAL_API_KEY,
  openRouterApiKey: parsed.data.OPENROUTER_API_KEY,
  geminiModel: parsed.data.GEMINI_MODEL,
  groqModel: parsed.data.GROQ_MODEL,
  mistralModel: parsed.data.MISTRAL_MODEL,
  openRouterModel: parsed.data.OPENROUTER_MODEL,
  aiDailyRequestLimit: parsed.data.AI_DAILY_REQUEST_LIMIT,
  aiRequestTimeoutMs: parsed.data.AI_REQUEST_TIMEOUT_MS,
  rateLimitWindowMs: parsed.data.RATE_LIMIT_WINDOW_MS,
  rateLimitMax: parsed.data.RATE_LIMIT_MAX,
  loginRateLimitMax: parsed.data.LOGIN_RATE_LIMIT_MAX,
  logLevel: parsed.data.LOG_LEVEL,
  trustProxy: parsed.data.TRUST_PROXY,
} as const
