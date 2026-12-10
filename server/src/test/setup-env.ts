import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const envFile = resolve(process.cwd(), '.env')
if (existsSync(envFile)) {
  process.loadEnvFile(envFile)
}

process.env.NODE_ENV = 'test'
process.env.LOG_LEVEL = 'silent'
process.env.BCRYPT_ROUNDS = '4'
process.env.RATE_LIMIT_MAX = '10000'
process.env.LOGIN_RATE_LIMIT_MAX = '10000'
process.env.DEV_MAIL_DIR = '.dev-mail-test'
if (!process.env.GOOGLE_CLIENT_ID) {
  // The server .env may set GOOGLE_CLIENT_ID to an empty string; tests need a value.
  process.env.GOOGLE_CLIENT_ID = 'test-google-client-id'
}
process.env.AUTH_SECRET = process.env.AUTH_SECRET ?? 'test-secret-0123456789abcdef0123456789abcdef'

if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
}
