import { prisma } from '../shared/prisma.js'

export const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL)

export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "ai_usage", "email_change_tokens", "recurring_rules", "goals", "budget_alerts", "budgets", "refresh_tokens", "password_reset_tokens", "email_verification_tokens", "records", "categories", "users" RESTART IDENTITY CASCADE',
  )
}
