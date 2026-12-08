import type { Budget, BudgetAlert, Category } from '../../generated/prisma/client.js'
import { NotFoundError } from '../../shared/errors.js'
import { prisma } from '../../shared/prisma.js'
import { periodRange, formatDateOnly } from './budgets.period.js'
import type {
  BudgetAlertLevelValue,
  BudgetAlertList,
  BudgetAlertPreferenceValue,
} from './budgets.schema.js'
import { spendingByCategory } from './budgets.spending.js'

type AlertWithBudget = BudgetAlert & { budget: Budget & { category: Category | null } }

export function toBudgetAlertResponse(alert: AlertWithBudget) {
  return {
    id: alert.id,
    level: alert.level,
    periodStart: formatDateOnly(alert.periodStart),
    isRead: alert.isRead,
    createdAt: alert.createdAt.toISOString(),
    budget: {
      id: alert.budget.id,
      scope: alert.budget.scope,
      amount: alert.budget.amount,
      category: alert.budget.category
        ? {
            id: alert.budget.category.id,
            name: alert.budget.category.name,
            type: alert.budget.category.type,
            isPredefined: alert.budget.category.isPredefined,
          }
        : null,
    },
  }
}

function enabledLevels(preference: BudgetAlertPreferenceValue): BudgetAlertLevelValue[] {
  return preference === 'BOTH' ? ['EIGHTY', 'HUNDRED'] : [preference]
}

/**
 * Creates the stored alert rows for the current budget period. Upserts make this safe to call after
 * every record or budget change, and keep the read state of an existing alert.
 */
export async function evaluateBudgetAlerts(
  userId: string,
  referenceDate = new Date(),
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { budgetPeriod: true, budgetAlertPreference: true },
  })

  if (!user) {
    return
  }

  const budgets = await prisma.budget.findMany({ where: { userId } })

  if (budgets.length === 0) {
    return
  }

  const { start, end } = periodRange(user.budgetPeriod, referenceDate)
  const { byCategory, total } = await spendingByCategory(userId, start, end)
  const levels = enabledLevels(user.budgetAlertPreference)

  for (const budget of budgets) {
    const spent =
      budget.scope === 'OVERALL'
        ? total
        : budget.categoryId
          ? (byCategory.get(budget.categoryId) ?? 0)
          : 0

    for (const level of levels) {
      const threshold = level === 'EIGHTY' ? budget.amount * 0.8 : budget.amount

      if (spent < threshold) {
        continue
      }

      await prisma.budgetAlert.upsert({
        where: {
          budgetId_level_periodStart: {
            budgetId: budget.id,
            level,
            periodStart: start,
          },
        },
        create: { userId, budgetId: budget.id, level, periodStart: start },
        update: {},
      })
    }
  }
}

export async function listBudgetAlerts(userId: string): Promise<BudgetAlertList> {
  const [alerts, unreadCount] = await Promise.all([
    prisma.budgetAlert.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { budget: { include: { category: true } } },
    }),
    prisma.budgetAlert.count({ where: { userId, isRead: false } }),
  ])

  return {
    alerts: alerts.map(toBudgetAlertResponse),
    unreadCount,
  }
}

export async function markBudgetAlertRead(userId: string, alertId: string): Promise<void> {
  const result = await prisma.budgetAlert.updateMany({
    where: { id: alertId, userId },
    data: { isRead: true },
  })

  if (result.count === 0) {
    throw new NotFoundError('This alert does not exist.', 'ALERT_NOT_FOUND')
  }
}

export async function markAllBudgetAlertsRead(userId: string): Promise<void> {
  await prisma.budgetAlert.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  })
}
