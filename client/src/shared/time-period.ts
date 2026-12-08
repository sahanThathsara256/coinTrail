export type PeriodPreset =
  | 'TODAY'
  | 'LAST_7_DAYS'
  | 'THIS_WEEK'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'THIS_YEAR'
  | 'ALL_TIME'
  | 'CUSTOM'

export const PERIOD_PRESETS: PeriodPreset[] = [
  'TODAY',
  'LAST_7_DAYS',
  'THIS_WEEK',
  'THIS_MONTH',
  'LAST_MONTH',
  'THIS_YEAR',
  'ALL_TIME',
  'CUSTOM',
]

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  TODAY: 'Today',
  LAST_7_DAYS: 'Last 7 days',
  THIS_WEEK: 'This week',
  THIS_MONTH: 'This month',
  LAST_MONTH: 'Last month',
  THIS_YEAR: 'This year',
  ALL_TIME: 'All time',
  CUSTOM: 'Custom range',
}

export interface ResolvedTimePeriod {
  from?: string
  to?: string
}

const DAY_MS = 24 * 60 * 60 * 1000

export function isPeriodPreset(value: string | null): value is PeriodPreset {
  return Boolean(value) && (PERIOD_PRESETS as string[]).includes(value as string)
}

export function todayDateOnly(now = new Date()): string {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

function toUtcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`)
}

function formatDate(value: Date): string {
  return value.toISOString().slice(0, 10)
}

function addDays(value: string, days: number): string {
  return formatDate(new Date(toUtcDate(value).getTime() + days * DAY_MS))
}

function monthStart(value: string): string {
  const date = toUtcDate(value)
  return formatDate(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)))
}

function monthEnd(value: string): string {
  const date = toUtcDate(value)
  return formatDate(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)))
}

/**
 * Turns a preset into the inclusive `from` and `to` dates the API expects.
 * Weeks start on Monday and months/years use the full calendar range. All time has no bounds.
 */
export function resolveTimePeriod(
  preset: PeriodPreset,
  today = todayDateOnly(),
  customFrom?: string,
  customTo?: string,
): ResolvedTimePeriod {
  switch (preset) {
    case 'TODAY':
      return { from: today, to: today }

    case 'LAST_7_DAYS':
      return { from: addDays(today, -6), to: today }

    case 'THIS_WEEK': {
      const daysSinceMonday = (toUtcDate(today).getUTCDay() + 6) % 7
      const monday = addDays(today, -daysSinceMonday)
      return { from: monday, to: addDays(monday, 6) }
    }

    case 'THIS_MONTH':
      return { from: monthStart(today), to: monthEnd(today) }

    case 'LAST_MONTH': {
      const previous = addDays(monthStart(today), -1)
      return { from: monthStart(previous), to: monthEnd(previous) }
    }

    case 'THIS_YEAR': {
      const date = toUtcDate(today)
      return {
        from: formatDate(new Date(Date.UTC(date.getUTCFullYear(), 0, 1))),
        to: formatDate(new Date(Date.UTC(date.getUTCFullYear(), 11, 31))),
      }
    }

    case 'CUSTOM':
      return customFrom && customTo && customFrom <= customTo
        ? { from: customFrom, to: customTo }
        : {}

    case 'ALL_TIME':
    default:
      return {}
  }
}
