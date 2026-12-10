import type { Category } from '../../generated/prisma/client.js'
import { parseDateOnly } from '../../shared/date-only.js'
import { prisma } from '../../shared/prisma.js'
import { judgeDuplicate, type DuplicateCandidate } from '../ai/ai.duplicates.js'
import { formatMinorUnits } from '../ai/ai.tools.js'
import type { PublicUser } from '../auth/auth.schema.js'
import type { RecordInput, RecordWarning } from './records.schema.js'

/**
 * A single expense is unusual when it is more than 3 times the user's average
 * expense in that category (backend rule, no AI involved).
 */
const UNUSUAL_SPENDING_FACTOR = 3

function toCandidate(input: RecordInput): DuplicateCandidate {
  return {
    title: input.title,
    description: input.description ?? null,
    amount: input.amount,
    date: input.date,
  }
}

function defaultDuplicateMessage(candidate: DuplicateCandidate, currency: string): string {
  return `You may have already added this record: "${candidate.title}" for ${formatMinorUnits(
    candidate.amount,
    currency,
  )} on ${candidate.date}.`
}

/**
 * Warns when the new expense is more than 3 times the user's average expense in
 * the same category. The average covers the records saved before this one, so a
 * first expense in a category never warns.
 */
async function unusualSpendingWarning(
  user: PublicUser,
  input: RecordInput,
  category: Category,
): Promise<RecordWarning | null> {
  if (input.type !== 'EXPENSE') {
    return null
  }

  const aggregate = await prisma.record.aggregate({
    where: {
      userId: user.id,
      categoryId: category.id,
      type: 'EXPENSE',
      deletedAt: null,
    },
    _avg: { amount: true },
  })

  const average = aggregate._avg.amount

  if (average === null || input.amount <= UNUSUAL_SPENDING_FACTOR * average) {
    return null
  }

  return {
    type: 'UNUSUAL_SPENDING',
    message: `This expense is more than ${UNUSUAL_SPENDING_FACTOR} times your usual spending in ${
      category.name
    } (average ${formatMinorUnits(average, user.currency)}).`,
  }
}

/**
 * Warns when a saved expense has the same title, amount, and exact date as the
 * new one. Backend rules find the candidate; the AI only judges whether the
 * descriptions look like an accidental repeat and writes the warning text.
 * When AI is unavailable the rule-based message is used so saving still works.
 */
async function duplicateWarning(
  user: PublicUser,
  input: RecordInput,
): Promise<RecordWarning | null> {
  if (input.type !== 'EXPENSE') {
    return null
  }

  const existing = await prisma.record.findFirst({
    where: {
      userId: user.id,
      type: 'EXPENSE',
      deletedAt: null,
      amount: input.amount,
      date: parseDateOnly(input.date),
      title: { equals: input.title, mode: 'insensitive' },
    },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
  })

  if (!existing) {
    return null
  }

  const candidate = toCandidate(input)
  const savedCandidate: DuplicateCandidate = {
    title: existing.title,
    description: existing.description,
    amount: existing.amount,
    date: existing.date.toISOString().slice(0, 10),
  }

  const judgment = await judgeDuplicate(user, candidate, savedCandidate)
  const defaultMessage = defaultDuplicateMessage(candidate, user.currency)

  if (judgment === null || judgment.duplicate) {
    return {
      type: 'DUPLICATE',
      message: judgment?.message ?? defaultMessage,
    }
  }

  return null
}

/**
 * The warnings shown to the user after a record is saved. They are computed
 * before the record is written, are never stored, and never block saving.
 */
export async function checkRecordWarnings(
  user: PublicUser,
  input: RecordInput,
  category: Category,
): Promise<RecordWarning[]> {
  const warnings = await Promise.all([
    unusualSpendingWarning(user, input, category),
    duplicateWarning(user, input),
  ])

  return warnings.filter((warning) => warning !== null)
}
