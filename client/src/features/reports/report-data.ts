import type { ReportDailyEntry } from '../../api/generated'

const DAY_MS = 24 * 60 * 60 * 1000

export function formatShortDate(value: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00.000Z`))
}

export function formatMonth(value: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}-01T00:00:00.000Z`))
}

function toUtc(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`)
}

function toDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10)
}

export interface TrendPoint {
  label: string
  income: number
  expenses: number
}

/** Builds daily, weekly, or monthly buckets depending on the length of the period. */
export function buildTrend(daily: ReportDailyEntry[], from?: string, to?: string): TrendPoint[] {
  const first = from ?? daily[0]?.date
  const last = to ?? daily.at(-1)?.date

  if (!first || !last) {
    return []
  }

  const start = toUtc(first)
  const end = toUtc(last)
  const dayCount = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1
  const entries = new Map(daily.map((entry) => [entry.date, entry]))

  if (dayCount <= 31) {
    const points: TrendPoint[] = []

    for (let index = 0; index < dayCount; index += 1) {
      const date = toDateOnly(new Date(start.getTime() + index * DAY_MS))
      const entry = entries.get(date)
      points.push({
        label: formatShortDate(date),
        income: entry?.income ?? 0,
        expenses: entry?.expenses ?? 0,
      })
    }

    return points
  }

  const buckets = new Map<string, TrendPoint>()

  for (let index = 0; index < dayCount; index += 1) {
    const current = new Date(start.getTime() + index * DAY_MS)
    const date = toDateOnly(current)
    const sinceMonday = (current.getUTCDay() + 6) % 7
    const key =
      dayCount <= 180
        ? toDateOnly(new Date(current.getTime() - sinceMonday * DAY_MS))
        : date.slice(0, 7)
    const point =
      buckets.get(key) ??
      ({
        label: dayCount <= 180 ? formatShortDate(key) : formatMonth(key),
        income: 0,
        expenses: 0,
      } satisfies TrendPoint)
    const entry = entries.get(date)
    point.income += entry?.income ?? 0
    point.expenses += entry?.expenses ?? 0
    buckets.set(key, point)
  }

  return [...buckets.values()]
}
