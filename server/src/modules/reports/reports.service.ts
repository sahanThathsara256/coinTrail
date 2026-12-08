import { DAY_MS, formatDateOnly, parseDateOnly } from '../../shared/date-only.js'
import { BadRequestError } from '../../shared/errors.js'
import { prisma } from '../../shared/prisma.js'
import type { ReportQuery, ReportResponse, ReportTotals } from './reports.schema.js'

interface DateRange {
  start: Date
  end: Date
}

const EMPTY_TOTALS: ReportTotals = { income: 0, expenses: 0, net: 0, recordCount: 0 }

function rangeWhere(userId: string, range: DateRange) {
  return {
    userId,
    deletedAt: null,
    date: { gte: range.start, lte: range.end },
  }
}

function previousRange(range: DateRange): DateRange {
  const lengthDays = Math.round((range.end.getTime() - range.start.getTime()) / DAY_MS) + 1
  const end = new Date(range.start.getTime() - DAY_MS)
  const start = new Date(end.getTime() - (lengthDays - 1) * DAY_MS)

  return { start, end }
}

async function resolveRange(userId: string, query: ReportQuery): Promise<DateRange | null> {
  if (query.from || query.to) {
    if (!query.from || !query.to) {
      throw new BadRequestError('Provide both a from date and a to date.', 'INVALID_REPORT_RANGE')
    }

    const start = parseDateOnly(query.from)
    const end = parseDateOnly(query.to)

    if (start.getTime() > end.getTime()) {
      throw new BadRequestError(
        'The from date must be on or before the to date.',
        'INVALID_REPORT_RANGE',
      )
    }

    return { start, end }
  }

  const bounds = await prisma.record.aggregate({
    where: { userId, deletedAt: null },
    _min: { date: true },
    _max: { date: true },
  })

  if (!bounds._min.date || !bounds._max.date) {
    return null
  }

  return { start: bounds._min.date, end: bounds._max.date }
}

async function loadTotals(userId: string, range: DateRange): Promise<ReportTotals> {
  const groups = await prisma.record.groupBy({
    by: ['type'],
    where: rangeWhere(userId, range),
    _sum: { amount: true },
    _count: { _all: true },
  })

  let income = 0
  let expenses = 0
  let recordCount = 0

  for (const group of groups) {
    const total = group._sum.amount ?? 0

    if (group.type === 'INCOME') {
      income += total
    } else {
      expenses += total
    }

    recordCount += group._count._all
  }

  return { income, expenses, net: income - expenses, recordCount }
}

async function loadDaily(userId: string, range: DateRange) {
  const groups = await prisma.record.groupBy({
    by: ['date', 'type'],
    where: rangeWhere(userId, range),
    _sum: { amount: true },
  })

  const days = new Map<string, { date: string; income: number; expenses: number }>()

  for (const group of groups) {
    const date = formatDateOnly(group.date)
    const entry = days.get(date) ?? { date, income: 0, expenses: 0 }
    const total = group._sum.amount ?? 0

    if (group.type === 'INCOME') {
      entry.income += total
    } else {
      entry.expenses += total
    }

    days.set(date, entry)
  }

  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
}

async function loadByCategory(userId: string, range: DateRange) {
  const groups = await prisma.record.groupBy({
    by: ['categoryId'],
    where: { ...rangeWhere(userId, range), type: 'EXPENSE' },
    _sum: { amount: true },
  })

  const categoryIds = groups.map((group) => group.categoryId)
  const categories = await prisma.category.findMany({
    where: { userId, id: { in: categoryIds } },
    select: { id: true, name: true },
  })
  const names = new Map(categories.map((category) => [category.id, category.name]))
  const expenseTotal = groups.reduce((total, group) => total + (group._sum.amount ?? 0), 0)

  return groups
    .map((group) => {
      const amount = group._sum.amount ?? 0

      return {
        categoryId: group.categoryId,
        name: names.get(group.categoryId) ?? 'Unknown',
        amount,
        percent: expenseTotal > 0 ? Math.round((amount / expenseTotal) * 1000) / 10 : 0,
      }
    })
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))
}

function metric(current: number, previous: number) {
  const change = current - previous

  return {
    current,
    previous,
    change,
    percentChange: previous === 0 ? null : Math.round((change / previous) * 1000) / 10,
  }
}

export async function getReport(userId: string, query: ReportQuery = {}): Promise<ReportResponse> {
  const range = await resolveRange(userId, query)

  if (!range) {
    return {
      period: { start: null, end: null },
      previousPeriod: null,
      totals: EMPTY_TOTALS,
      previousTotals: null,
      comparison: null,
      byCategory: [],
      daily: [],
    }
  }

  const isAllTime = !query.from && !query.to
  const previous = isAllTime ? null : previousRange(range)

  const [totals, byCategory, daily, previousTotals] = await Promise.all([
    loadTotals(userId, range),
    loadByCategory(userId, range),
    loadDaily(userId, range),
    previous ? loadTotals(userId, previous) : Promise.resolve(null),
  ])

  return {
    period: { start: formatDateOnly(range.start), end: formatDateOnly(range.end) },
    previousPeriod: previous
      ? { start: formatDateOnly(previous.start), end: formatDateOnly(previous.end) }
      : null,
    totals,
    previousTotals,
    comparison:
      previousTotals === null
        ? null
        : {
            income: metric(totals.income, previousTotals.income),
            expenses: metric(totals.expenses, previousTotals.expenses),
            net: metric(totals.net, previousTotals.net),
          },
    byCategory,
    daily,
  }
}
