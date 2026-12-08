import type { Budget, Category } from '../../generated/prisma/client.js'
import { BadRequestError, NotFoundError } from '../../shared/errors.js'
import { prisma } from '../../shared/prisma.js'
import { evaluateBudgetAlerts } from './budgets.alerts.js'
import {
  convertAmount,
  formatDateOnly,
  parseDateOnly,
  periodRange,
  todayDateOnly,
} from './budgets.period.js'
import type {
  BudgetAlertPreferenceValue,
  BudgetPeriodValue,
  BudgetQuery,
  BudgetResponse,
  BudgetSummary,
} from './budgets.schema.js'
import { spendingByCategory } from './budgets.spending.js'

type BudgetWithCategory = Budget & { category: Category | null }

function toBudgetResponse(budget: BudgetWithCategory, spent: number): BudgetResponse {
  return {
    id: budget.id,
    scope: budget.scope,
    category: budget.category
      ? {
          id: budget.category.id,
          name: budget.category.name,
          type: budget.category.type,
          isPredefined: budget.category.isPredefined,
        }
      : null,
    amount: budget.amount,
    spent,
    remaining: budget.amount - spent,
    percent: budget.amount > 0 ? Math.round((spent / budget.amount) * 1000) / 10 : 0,
  }
}

async function currentBudgetContext(userId: string, today?: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { budgetPeriod: true },
  })

  if (!user) {
    throw new NotFoundError('This user does not exist.', 'USER_NOT_FOUND')
  }

  const referenceDate = parseDateOnly(today ?? todayDateOnly())
  const { start, end } = periodRange(user.budgetPeriod, referenceDate)

  return { period: user.budgetPeriod, referenceDate, start, end }
}

export async function getBudgetSummary(
  userId: string,
  query: BudgetQuery = {},
): Promise<BudgetSummary> {
  const { period, start, end } = await currentBudgetContext(userId, query.today)

  const [budgets, spending] = await Promise.all([
    prisma.budget.findMany({
      where: { userId },
      include: { category: true },
    }),
    spendingByCategory(userId, start, end),
  ])

  const ordered = budgets.sort((a, b) => {
    if (a.scope !== b.scope) {
      return a.scope === 'OVERALL' ? -1 : 1
    }

    return (a.category?.name ?? '').localeCompare(b.category?.name ?? '')
  })

  return {
    budgetPeriod: period,
    period: { start: formatDateOnly(start), end: formatDateOnly(end) },
    budgets: ordered.map((budget) => {
      const spent =
        budget.scope === 'OVERALL'
          ? spending.total
          : budget.categoryId
            ? (spending.byCategory.get(budget.categoryId) ?? 0)
            : 0

      return toBudgetResponse(budget, spent)
    }),
  }
}

export async function setBudgetPeriod(
  userId: string,
  period: BudgetPeriodValue,
): Promise<BudgetSummary> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { budgetPeriod: true },
  })

  if (!user) {
    throw new NotFoundError('This user does not exist.', 'USER_NOT_FOUND')
  }

  if (user.budgetPeriod !== period) {
    const budgets = await prisma.budget.findMany({ where: { userId } })
    const now = new Date()

    await prisma.$transaction([
      ...budgets.map((budget) =>
        prisma.budget.update({
          where: { id: budget.id },
          data: { amount: convertAmount(budget.amount, user.budgetPeriod, period, now) },
        }),
      ),
      prisma.user.update({ where: { id: userId }, data: { budgetPeriod: period } }),
    ])
  }

  await evaluateBudgetAlerts(userId)
  return getBudgetSummary(userId)
}

export async function setOverallBudget(userId: string, amount: number): Promise<BudgetSummary> {
  const existing = await prisma.budget.findFirst({ where: { userId, scope: 'OVERALL' } })

  if (existing) {
    await prisma.budget.update({ where: { id: existing.id }, data: { amount } })
  } else {
    await prisma.budget.create({ data: { userId, scope: 'OVERALL', amount } })
  }

  await evaluateBudgetAlerts(userId)
  return getBudgetSummary(userId)
}

export async function setCategoryBudget(
  userId: string,
  categoryId: string,
  amount: number,
): Promise<BudgetSummary> {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
  })

  if (!category) {
    throw new NotFoundError('This category does not exist.', 'CATEGORY_NOT_FOUND')
  }

  if (category.type !== 'EXPENSE') {
    throw new BadRequestError('Budgets can only use expense categories.', 'INVALID_BUDGET_CATEGORY')
  }

  await prisma.budget.upsert({
    where: { userId_categoryId: { userId, categoryId } },
    create: { userId, scope: 'CATEGORY', categoryId, amount },
    update: { amount, scope: 'CATEGORY' },
  })

  await evaluateBudgetAlerts(userId)
  return getBudgetSummary(userId)
}

export async function deleteOverallBudget(userId: string): Promise<BudgetSummary> {
  const result = await prisma.budget.deleteMany({ where: { userId, scope: 'OVERALL' } })

  if (result.count === 0) {
    throw new NotFoundError('This budget does not exist.', 'BUDGET_NOT_FOUND')
  }

  return getBudgetSummary(userId)
}

export async function deleteCategoryBudget(
  userId: string,
  categoryId: string,
): Promise<BudgetSummary> {
  const result = await prisma.budget.deleteMany({
    where: { userId, categoryId, scope: 'CATEGORY' },
  })

  if (result.count === 0) {
    throw new NotFoundError('This budget does not exist.', 'BUDGET_NOT_FOUND')
  }

  return getBudgetSummary(userId)
}

export async function setBudgetAlertPreference(
  userId: string,
  preference: BudgetAlertPreferenceValue,
): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { budgetAlertPreference: preference },
  })
}
