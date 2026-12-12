import { z } from 'zod'
import { formatDateOnly, parseDateOnly } from '../../shared/date-only.js'
import { prisma } from '../../shared/prisma.js'

export const chatToolNames = [
  'spending_by_category',
  'income_vs_expense',
  'top_expenses',
  'search_records',
] as const

export type ChatToolName = (typeof chatToolNames)[number]

export interface ToolDefaults {
  from?: string
  to?: string
  currency: string
}

interface ResolvedRange {
  start: Date
  end: Date
  from: string
  to: string
}

const rangeArgs = {
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
}

const spendingArgsSchema = z.object(rangeArgs)
const incomeArgsSchema = z.object(rangeArgs)
const topExpensesArgsSchema = z.object({
  ...rangeArgs,
  limit: z.coerce.number().int().min(1).max(20).default(5),
})
const searchArgsSchema = z.object({
  ...rangeArgs,
  text: z.string().trim().min(1).max(120).optional(),
  tag: z.string().trim().min(1).max(40).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  minAmount: z.coerce.number().int().min(0).optional(),
  maxAmount: z.coerce.number().int().min(0).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

function currencyDigits(currency: string): number {
  try {
    return (
      new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    )
  } catch {
    return 2
  }
}

export function formatMinorUnits(amount: number, currency: string): string {
  const digits = currencyDigits(currency)

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount / 10 ** digits)
}

/**
 * Converts an amount text such as "350", "12.50", or "12,50" into whole minor
 * units, using the same digit-based math as the client's parser. Returns null
 * when the text is not a plain positive amount or does not fit a record.
 */
export function parseMoneyText(text: string, currency: string): number | null {
  const trimmed = text.trim()

  // The AI may answer with a comma as the decimal separator.
  const withDotDecimal = /^\d+,\d{1,2}$/.test(trimmed) ? trimmed.replace(',', '.') : trimmed
  const normalized = withDotDecimal.replace(/,/g, '')

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null
  }

  const [whole = '', fraction = ''] = normalized.split('.')
  const digits = currencyDigits(currency)

  if (!whole || fraction.length > digits) {
    return null
  }

  const minorUnits = Number(`${whole}${fraction.padEnd(digits, '0')}`)

  if (!Number.isSafeInteger(minorUnits) || minorUnits > 2_000_000_000) {
    return null
  }

  return minorUnits
}

function money(amount: number, currency: string) {
  return { amount, formatted: formatMinorUnits(amount, currency) }
}

function resolveRange(
  args: { from?: string; to?: string },
  defaults: ToolDefaults,
): ResolvedRange | null {
  const from = args.from && args.to ? args.from : defaults.from
  const to = args.from && args.to ? args.to : defaults.to

  if (!from || !to) {
    return null
  }

  const start = parseDateOnly(from)
  const end = parseDateOnly(to)

  if (start.getTime() > end.getTime()) {
    throw new Error('The from date must be on or before the to date.')
  }

  return { start, end, from, to }
}

function rangeWhere(userId: string, range: ResolvedRange | null) {
  return {
    userId,
    deletedAt: null,
    ...(range ? { date: { gte: range.start, lte: range.end } } : {}),
  }
}

async function spendingByCategory(
  userId: string,
  args: { from?: string; to?: string },
  defaults: ToolDefaults,
) {
  const range = resolveRange(args, defaults)
  const groups = await prisma.record.groupBy({
    by: ['categoryId'],
    where: { ...rangeWhere(userId, range), type: 'EXPENSE' },
    _sum: { amount: true },
  })

  const categories = await prisma.category.findMany({
    where: { userId, id: { in: groups.map((group) => group.categoryId) } },
    select: { id: true, name: true },
  })
  const names = new Map(categories.map((category) => [category.id, category.name]))
  const total = groups.reduce((sum, group) => sum + (group._sum.amount ?? 0), 0)

  return {
    from: range?.from ?? null,
    to: range?.to ?? null,
    currency: defaults.currency,
    total: money(total, defaults.currency),
    categories: groups
      .map((group) => {
        const amount = group._sum.amount ?? 0

        return {
          name: names.get(group.categoryId) ?? 'Unknown',
          ...money(amount, defaults.currency),
          percent: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0,
        }
      })
      .sort((a, b) => b.amount - a.amount),
  }
}

async function incomeVsExpense(
  userId: string,
  args: { from?: string; to?: string },
  defaults: ToolDefaults,
) {
  const range = resolveRange(args, defaults)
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

  return {
    from: range?.from ?? null,
    to: range?.to ?? null,
    currency: defaults.currency,
    income: money(income, defaults.currency),
    expenses: money(expenses, defaults.currency),
    net: money(income - expenses, defaults.currency),
    recordCount,
  }
}

async function topExpenses(
  userId: string,
  args: { from?: string; to?: string; limit: number },
  defaults: ToolDefaults,
) {
  const range = resolveRange(args, defaults)
  const records = await prisma.record.findMany({
    where: { ...rangeWhere(userId, range), type: 'EXPENSE' },
    orderBy: [{ amount: 'desc' }, { date: 'desc' }],
    take: args.limit,
    include: { category: { select: { name: true } } },
  })

  return {
    from: range?.from ?? null,
    to: range?.to ?? null,
    currency: defaults.currency,
    expenses: records.map((record) => ({
      title: record.title,
      category: record.category.name,
      date: formatDateOnly(record.date),
      ...money(record.amount, defaults.currency),
    })),
  }
}

async function searchRecords(
  userId: string,
  args: z.infer<typeof searchArgsSchema>,
  defaults: ToolDefaults,
) {
  const range = resolveRange(args, defaults)
  const text = args.text
  const tag = args.tag
  const category = args.category

  const records = await prisma.record.findMany({
    where: {
      ...rangeWhere(userId, range),
      ...(text
        ? {
            OR: [
              { title: { contains: text, mode: 'insensitive' as const } },
              { description: { contains: text, mode: 'insensitive' as const } },
              { notes: { contains: text, mode: 'insensitive' as const } },
            ],
          }
        : {}),
      ...(tag ? { tags: { has: tag } } : {}),
      ...(category
        ? { category: { name: { equals: category, mode: 'insensitive' as const } } }
        : {}),
      ...(args.minAmount !== undefined || args.maxAmount !== undefined
        ? {
            amount: {
              ...(args.minAmount !== undefined ? { gte: args.minAmount } : {}),
              ...(args.maxAmount !== undefined ? { lte: args.maxAmount } : {}),
            },
          }
        : {}),
    },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    take: args.limit,
    include: { category: { select: { name: true } } },
  })

  return {
    from: range?.from ?? null,
    to: range?.to ?? null,
    currency: defaults.currency,
    count: records.length,
    records: records.map((record) => ({
      title: record.title,
      category: record.category.name,
      type: record.type,
      date: formatDateOnly(record.date),
      tags: record.tags,
      ...money(record.amount, defaults.currency),
    })),
  }
}

/**
 * Runs one of the four fixed, user-scoped chat tools. The user ID always comes
 * from the session; tool arguments can never widen it.
 */
export async function executeChatTool(
  userId: string,
  name: string,
  rawArguments: unknown,
  defaults: ToolDefaults,
): Promise<unknown> {
  try {
    switch (name) {
      case 'spending_by_category': {
        const args = spendingArgsSchema.parse(rawArguments ?? {})
        return await spendingByCategory(userId, args, defaults)
      }
      case 'income_vs_expense': {
        const args = incomeArgsSchema.parse(rawArguments ?? {})
        return await incomeVsExpense(userId, args, defaults)
      }
      case 'top_expenses': {
        const args = topExpensesArgsSchema.parse(rawArguments ?? {})
        return await topExpenses(userId, args, defaults)
      }
      case 'search_records': {
        const args = searchArgsSchema.parse(rawArguments ?? {})
        return await searchRecords(userId, args, defaults)
      }
      default:
        return { error: `Unknown tool. Use one of: ${chatToolNames.join(', ')}.` }
    }
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? `The tool could not run: ${error.message}`
          : 'The tool could not run.',
    }
  }
}
