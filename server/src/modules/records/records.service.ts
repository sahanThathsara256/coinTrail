import type { Category, Prisma, Record as RecordModel } from '../../generated/prisma/client.js'
import { BadRequestError, NotFoundError } from '../../shared/errors.js'
import { prisma } from '../../shared/prisma.js'
import type { PublicUser } from '../auth/auth.schema.js'
import { ensureDefaultCategories } from '../categories/categories.service.js'
import { evaluateBudgetAlerts } from '../budgets/budgets.alerts.js'
import type {
  ListRecordsQuery,
  RecordCreateResponse,
  RecordInput,
  RecordResponse,
} from './records.schema.js'
import { checkRecordWarnings } from './records.warnings.js'

type RecordWithCategory = RecordModel & { category: Category }

const recordInclude = { category: true } as const
const RECORD_NOT_FOUND = 'This record does not exist or was already deleted.'
const TRASH_RETENTION_DAYS = 30

function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`)
}

function formatDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10)
}

export function toRecordResponse(record: RecordWithCategory): RecordResponse {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    notes: record.notes,
    tags: record.tags,
    amount: record.amount,
    type: record.type,
    date: formatDateOnly(record.date),
    category: {
      id: record.category.id,
      name: record.category.name,
      type: record.category.type,
      isPredefined: record.category.isPredefined,
    },
    deletedAt: record.deletedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  }
}

async function requireCategory(
  userId: string,
  categoryId: string,
  type: RecordInput['type'],
): Promise<Category> {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId, type },
  })

  if (!category) {
    throw new BadRequestError('Choose a category that matches this record.', 'INVALID_CATEGORY')
  }

  return category
}

function recordData(input: RecordInput) {
  return {
    type: input.type,
    title: input.title,
    description: input.description ?? null,
    notes: input.notes ?? null,
    tags: input.tags ?? [],
    amount: input.amount,
    date: parseDateOnly(input.date),
    categoryId: input.categoryId,
  }
}

export async function listRecords(
  userId: string,
  query: ListRecordsQuery,
): Promise<RecordResponse[]> {
  const where: Prisma.RecordWhereInput = {
    userId,
    deletedAt: query.trashed === 'true' ? { not: null } : null,
  }

  if (query.type) {
    where.type = query.type
  }

  if (query.categoryId) {
    where.categoryId = query.categoryId
  }

  if (query.from || query.to) {
    where.date = {
      ...(query.from ? { gte: parseDateOnly(query.from) } : {}),
      ...(query.to ? { lte: parseDateOnly(query.to) } : {}),
    }
  }

  if (query.minAmount !== undefined || query.maxAmount !== undefined) {
    where.amount = {
      ...(query.minAmount !== undefined ? { gte: query.minAmount } : {}),
      ...(query.maxAmount !== undefined ? { lte: query.maxAmount } : {}),
    }
  }

  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: 'insensitive' } },
      { description: { contains: query.search, mode: 'insensitive' } },
      { notes: { contains: query.search, mode: 'insensitive' } },
    ]
  }

  if (query.tag) {
    where.tags = { has: query.tag }
  }

  const records = await prisma.record.findMany({
    where,
    include: recordInclude,
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    take: 500,
  })

  return records.map(toRecordResponse)
}

export async function createRecord(
  user: PublicUser,
  input: RecordInput,
): Promise<RecordCreateResponse> {
  await ensureDefaultCategories(user.id)
  const category = await requireCategory(user.id, input.categoryId, input.type)

  // The warnings compare the new record against what is already saved, so they
  // run before the write; they are returned with the response, never stored.
  const warnings = await checkRecordWarnings(user, input, category)

  const record = await prisma.record.create({
    data: { userId: user.id, ...recordData(input) },
    include: recordInclude,
  })

  await evaluateBudgetAlerts(user.id)

  return { record: toRecordResponse(record), warnings }
}

export async function updateRecord(
  userId: string,
  recordId: string,
  input: RecordInput,
): Promise<RecordResponse> {
  const existing = await prisma.record.findFirst({
    where: { id: recordId, userId, deletedAt: null },
  })

  if (!existing) {
    throw new NotFoundError(RECORD_NOT_FOUND, 'RECORD_NOT_FOUND')
  }

  await requireCategory(userId, input.categoryId, input.type)

  const record = await prisma.record.update({
    where: { id: existing.id },
    data: recordData(input),
    include: recordInclude,
  })

  await evaluateBudgetAlerts(userId)

  return toRecordResponse(record)
}

export async function softDeleteRecord(userId: string, recordId: string): Promise<void> {
  const result = await prisma.record.updateMany({
    where: { id: recordId, userId, deletedAt: null },
    data: { deletedAt: new Date() },
  })

  if (result.count === 0) {
    throw new NotFoundError(RECORD_NOT_FOUND, 'RECORD_NOT_FOUND')
  }
}

export async function restoreRecord(userId: string, recordId: string): Promise<RecordResponse> {
  const existing = await prisma.record.findFirst({
    where: { id: recordId, userId, deletedAt: { not: null } },
  })

  if (!existing) {
    throw new NotFoundError('This record is not in the trash.', 'RECORD_NOT_FOUND')
  }

  const record = await prisma.record.update({
    where: { id: existing.id },
    data: { deletedAt: null },
    include: recordInclude,
  })

  await evaluateBudgetAlerts(userId)

  return toRecordResponse(record)
}

/**
 * Permanently removes records that have been in the trash for 30 days.
 * Called by the cleanup job on startup and once a day; returns the number removed.
 */
export async function purgeExpiredRecords(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000)
  const result = await prisma.record.deleteMany({
    where: { deletedAt: { lte: cutoff } },
  })

  return result.count
}
