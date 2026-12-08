import { DAY_MS } from '../../shared/date-only.js'
import type { BudgetPeriodValue } from './budgets.schema.js'

export { formatDateOnly, parseDateOnly, todayDateOnly } from '../../shared/date-only.js'

function startOfUtcDay(value: Date): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()))
}

function addDays(value: Date, days: number): Date {
  return new Date(value.getTime() + days * DAY_MS)
}

/** Weeks start on Monday, per the product decision. */
export function periodRange(
  period: BudgetPeriodValue,
  referenceDate: Date,
): { start: Date; end: Date } {
  const date = startOfUtcDay(referenceDate)

  if (period === 'WEEKLY') {
    const daysSinceMonday = (date.getUTCDay() + 6) % 7
    const start = addDays(date, -daysSinceMonday)
    return { start, end: addDays(start, 6) }
  }

  if (period === 'MONTHLY') {
    return {
      start: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)),
      end: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)),
    }
  }

  return {
    start: new Date(Date.UTC(date.getUTCFullYear(), 0, 1)),
    end: new Date(Date.UTC(date.getUTCFullYear(), 11, 31)),
  }
}

export function daysInPeriod(period: BudgetPeriodValue, referenceDate: Date): number {
  const { start, end } = periodRange(period, referenceDate)
  return Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1
}

/**
 * Converts a budget amount between periods using the exact days in the current week, month, or
 * year, as required by `architecture.md`.
 */
export function convertAmount(
  amount: number,
  from: BudgetPeriodValue,
  to: BudgetPeriodValue,
  referenceDate: Date,
): number {
  if (from === to) {
    return amount
  }

  const fromDays = daysInPeriod(from, referenceDate)
  const toDays = daysInPeriod(to, referenceDate)
  return Math.max(1, Math.round((amount * toDays) / fromDays))
}
