import { prisma } from '../shared/prisma.js'

export const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL)

export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "refresh_tokens", "password_reset_tokens", "email_verification_tokens", "users" RESTART IDENTITY CASCADE',
  )
}
