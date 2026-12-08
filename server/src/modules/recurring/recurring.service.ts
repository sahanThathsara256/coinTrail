import type { Category, RecurringRule } from '../../generated/prisma/client.js'
import { BadRequestError, NotFoundError } from '../../shared/errors.js'
import { prisma } from '../../shared/prisma.js'
import { ensureDefaultCategories } from '../categories/categories.service.js'
import { formatDateOnly, parseDateOnly, todayDateOnly } from '../../shared/date-only.js'
import { evaluateBudgetAlerts } from '../budgets/budgets.alerts.js'
import { toRecordResponse } from '../records/records.service.js'
import type { RecordResponse } from '../records/records.schema.js'
import { monthlyAmount, nextFutureDueDate } from './recurring.dates.js'
import type {
  RecurringListResponse,
  RecurringRuleInput,
  RecurringRuleResponse,
} from './recurring.schema.js'

type RecurringRuleWithCategory = RecurringRule & { category: Category }

const ruleInclude = { category: true } as const
const RECURRING_NOT_FOUND = 'This recurring expense does not exist.'

function toRecurringResponse(rule: RecurringRuleWithCategory, today: Date): RecurringRuleResponse {
  return {
    id: rule.id,
    title: rule.title,
    amount: rule.amount,
    frequency: rule.frequency,
    nextDueDate: formatDateOnly(rule.nextDueDate),
    isSubscription: rule.isSubscription,
    category: {
      id: rule.category.id,
      name: rule.category.name,
      type: rule.category.type,
      isPredefined: rule.category.isPredefined,
    },
    monthlyAmount: monthlyAmount(rule.amount, rule.frequency),
    isDue: rule.nextDueDate.getTime() <= today.getTime(),
    createdAt: rule.createdAt.toISOString(),
    updatedAt: rule.updatedAt.toISOString(),
  }
}

function ruleData(input: RecurringRuleInput) {
  return {
    title: input.title,
    amount: input.amount,
    categoryId: input.categoryId,
    frequency: input.frequency,
    nextDueDate: parseDateOnly(input.nextDueDate),
    isSubscription: input.isSubscription,
  }
}

async function requireExpenseCategory(userId: string, categoryId: string): Promise<Category> {
  const category = await prisma.category.findFirst({ where: { id: categoryId, userId } })

  if (!category) {
    throw new NotFoundError('This category does not exist.', 'CATEGORY_NOT_FOUND')
  }

  if (category.type !== 'EXPENSE') {
    throw new BadRequestError(
      'Recurring expenses can only use expense categories.',
      'INVALID_RECURRING_CATEGORY',
    )
  }

  return category
}

function referenceDate(today?: string): Date {
  return parseDateOnly(today ?? todayDateOnly())
}

export async function listRecurringRules(
  userId: string,
  today?: string,
): Promise<RecurringListResponse> {
  const reference = referenceDate(today)
  const rules = await prisma.recurringRule.findMany({
    where: { userId },
    include: ruleInclude,
    orderBy: [{ nextDueDate: 'asc' }, { createdAt: 'asc' }],
  })

  const responses = rules.map((rule) => toRecurringResponse(rule, reference))

  return {
    today: formatDateOnly(reference),
    rules: responses,
    dueCount: responses.filter((rule) => rule.isDue).length,
    subscriptionMonthlyTotal: responses
      .filter((rule) => rule.isSubscription)
      .reduce((total, rule) => total + rule.monthlyAmount, 0),
  }
}

export async function createRecurringRule(
  userId: string,
  input: RecurringRuleInput,
): Promise<RecurringRuleResponse> {
  await ensureDefaultCategories(userId)
  await requireExpenseCategory(userId, input.categoryId)

  const rule = await prisma.recurringRule.create({
    data: { userId, ...ruleData(input) },
    include: ruleInclude,
  })

  return toRecurringResponse(rule, referenceDate())
}

export async function updateRecurringRule(
  userId: string,
  ruleId: string,
  input: RecurringRuleInput,
): Promise<RecurringRuleResponse> {
  const existing = await prisma.recurringRule.findFirst({ where: { id: ruleId, userId } })

  if (!existing) {
    throw new NotFoundError(RECURRING_NOT_FOUND, 'RECURRING_NOT_FOUND')
  }

  await requireExpenseCategory(userId, input.categoryId)

  const rule = await prisma.recurringRule.update({
    where: { id: existing.id },
    data: ruleData(input),
    include: ruleInclude,
  })

  return toRecurringResponse(rule, referenceDate())
}

export async function deleteRecurringRule(userId: string, ruleId: string): Promise<void> {
  const result = await prisma.recurringRule.deleteMany({ where: { id: ruleId, userId } })

  if (result.count === 0) {
    throw new NotFoundError(RECURRING_NOT_FOUND, 'RECURRING_NOT_FOUND')
  }
}

async function requireDueRule(
  userId: string,
  ruleId: string,
  today?: string,
): Promise<{ rule: RecurringRuleWithCategory; reference: Date }> {
  const rule = await prisma.recurringRule.findFirst({
    where: { id: ruleId, userId },
    include: ruleInclude,
  })

  if (!rule) {
    throw new NotFoundError(RECURRING_NOT_FOUND, 'RECURRING_NOT_FOUND')
  }

  const reference = referenceDate(today)

  if (rule.nextDueDate.getTime() > reference.getTime()) {
    throw new BadRequestError('This recurring expense is not due yet.', 'RECURRING_NOT_DUE')
  }

  return { rule, reference }
}

export async function confirmRecurringRule(
  userId: string,
  ruleId: string,
  today?: string,
): Promise<{ rule: RecurringRuleResponse; record: RecordResponse }> {
  const { rule, reference } = await requireDueRule(userId, ruleId, today)
  const nextDueDate = nextFutureDueDate(rule.nextDueDate, rule.frequency, reference)

  const [record, updated] = await prisma.$transaction([
    prisma.record.create({
      data: {
        userId,
        categoryId: rule.categoryId,
        type: 'EXPENSE',
        title: rule.title,
        amount: rule.amount,
        date: rule.nextDueDate,
        tags: [],
      },
      include: { category: true },
    }),
    prisma.recurringRule.update({
      where: { id: rule.id },
      data: { nextDueDate },
      include: ruleInclude,
    }),
  ])

  await evaluateBudgetAlerts(userId)

  return {
    rule: toRecurringResponse(updated, reference),
    record: toRecordResponse(record),
  }
}

export async function skipRecurringRule(
  userId: string,
  ruleId: string,
  today?: string,
): Promise<RecurringRuleResponse> {
  const { rule, reference } = await requireDueRule(userId, ruleId, today)
  const nextDueDate = nextFutureDueDate(rule.nextDueDate, rule.frequency, reference)

  const updated = await prisma.recurringRule.update({
    where: { id: rule.id },
    data: { nextDueDate },
    include: ruleInclude,
  })

  return toRecurringResponse(updated, reference)
}
