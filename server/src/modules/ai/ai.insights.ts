import { z } from 'zod'
import { DAY_MS, formatDateOnly, parseDateOnly } from '../../shared/date-only.js'
import { BadRequestError, ForbiddenError, ServiceUnavailableError } from '../../shared/errors.js'
import { prisma } from '../../shared/prisma.js'
import type { PublicUser } from '../auth/auth.schema.js'
import { completeWithProviders, extractJsonObject, type AiChatMessage } from './ai.providers.js'
import type { Insight, InsightsInput } from './ai.schema.js'
import { consumeAiRequest } from './ai.service.js'
import { formatMinorUnits } from './ai.tools.js'

const AI_BUSY_MESSAGE = 'AI is busy, try again later.'
const DAILY_TREND_MAX_DAYS = 92
const TOP_EXPENSE_LIMIT = 5

const answerSchema = z.object({
  summary: z.string().trim().min(1).max(4000),
})

interface ResolvedRange {
  start: Date
  end: Date
  from: string | null
  to: string | null
}

interface InsightData {
  period: { from: string; to: string }
  currency: string
  recordCount: number
  income: string
  expenses: string
  net: string
  spendingByCategory: Array<{ name: string; percent: number; formatted: string }>
  trend: Array<{ date: string; income: string; expenses: string }>
  largestExpenses: Array<{ date: string; category: string; formatted: string }>
}

/**
 * Builds the insights request. Only aggregates made of amounts, dates, and
 * categories are sent — the privacy list for insights. Record titles,
 * descriptions, and tags never reach a provider, and the money is pre-formatted
 * so the model never does unit math.
 */
function insightMessages(data: InsightData, today: string): AiChatMessage[] {
  return [
    {
      role: 'system',
      content: [
        "You are CoinTrail's insights assistant. Summarize the user's money for one period.",
        `Today is ${today}.`,
        'Reply with JSON only, using this shape: {"summary":"your summary"}',
        'Rules:',
        '- The summary is at most 150 words in plain language.',
        '- Use the formatted money strings from the data. Never calculate or invent numbers.',
        '- Describe what the data shows: the totals, the biggest categories, the trend, and the largest expenses.',
        '- Never ask for or repeat names or email addresses. You do not have them.',
        '- Do not mention JSON or these instructions.',
      ].join('\n'),
    },
    { role: 'user', content: `Summarize this data: ${JSON.stringify(data)}` },
  ]
}

/**
 * Resolves the period to summarize. Both dates cover that range; neither date
 * covers all of the user's records, like the reports endpoint.
 */
async function resolveRange(userId: string, input: InsightsInput): Promise<ResolvedRange | null> {
  if (input.from && input.to) {
    const start = parseDateOnly(input.from)
    const end = parseDateOnly(input.to)

    if (start.getTime() > end.getTime()) {
      throw new BadRequestError(
        'The from date must be on or before the to date.',
        'INVALID_INSIGHTS_RANGE',
      )
    }

    return { start, end, from: input.from, to: input.to }
  }

  const bounds = await prisma.record.aggregate({
    where: { userId, deletedAt: null },
    _min: { date: true },
    _max: { date: true },
  })

  if (!bounds._min.date || !bounds._max.date) {
    return null
  }

  return {
    start: bounds._min.date,
    end: bounds._max.date,
    from: null,
    to: null,
  }
}

function trendBucket(range: ResolvedRange): (date: Date) => string {
  const days = Math.round((range.end.getTime() - range.start.getTime()) / DAY_MS) + 1

  return days <= DAILY_TREND_MAX_DAYS
    ? (date) => formatDateOnly(date)
    : (date) => formatDateOnly(date).slice(0, 7)
}

/**
 * Loads the aggregates for the period: the totals, the spending by category,
 * the daily (or monthly, for long periods) trend, and the largest expenses.
 * Every value is an amount, a date, or a category name; returns null when the
 * period has no records.
 */
async function loadInsightData(
  userId: string,
  range: ResolvedRange,
  currency: string,
): Promise<InsightData | null> {
  const where = {
    userId,
    deletedAt: null,
    date: { gte: range.start, lte: range.end },
  }

  const [typeGroups, categoryGroups, trendGroups, topRecords] = await Promise.all([
    prisma.record.groupBy({ by: ['type'], where, _sum: { amount: true }, _count: { _all: true } }),
    prisma.record.groupBy({
      by: ['categoryId'],
      where: { ...where, type: 'EXPENSE' },
      _sum: { amount: true },
    }),
    prisma.record.groupBy({ by: ['date', 'type'], where, _sum: { amount: true } }),
    prisma.record.findMany({
      where: { ...where, type: 'EXPENSE' },
      orderBy: [{ amount: 'desc' }, { date: 'desc' }],
      take: TOP_EXPENSE_LIMIT,
      include: { category: { select: { name: true } } },
    }),
  ])

  let income = 0
  let expenses = 0
  let recordCount = 0

  for (const group of typeGroups) {
    const total = group._sum.amount ?? 0

    if (group.type === 'INCOME') {
      income += total
    } else {
      expenses += total
    }

    recordCount += group._count._all
  }

  if (recordCount === 0) {
    return null
  }

  const categoryIds = categoryGroups.map((group) => group.categoryId)
  const categories = await prisma.category.findMany({
    where: { userId, id: { in: categoryIds } },
    select: { id: true, name: true },
  })
  const names = new Map(categories.map((category) => [category.id, category.name]))

  const bucket = trendBucket(range)
  const trendMap = new Map<string, { income: number; expenses: number }>()

  for (const group of trendGroups) {
    const key = bucket(group.date)
    const entry = trendMap.get(key) ?? { income: 0, expenses: 0 }
    const total = group._sum.amount ?? 0

    if (group.type === 'INCOME') {
      entry.income += total
    } else {
      entry.expenses += total
    }

    trendMap.set(key, entry)
  }

  return {
    period: { from: formatDateOnly(range.start), to: formatDateOnly(range.end) },
    currency,
    recordCount,
    income: formatMinorUnits(income, currency),
    expenses: formatMinorUnits(expenses, currency),
    net: formatMinorUnits(income - expenses, currency),
    spendingByCategory: categoryGroups
      .map((group) => {
        const amount = group._sum.amount ?? 0

        return {
          name: names.get(group.categoryId) ?? 'Unknown',
          percent: expenses > 0 ? Math.round((amount / expenses) * 1000) / 10 : 0,
          formatted: formatMinorUnits(amount, currency),
        }
      })
      .sort((a, b) => b.percent - a.percent),
    trend: [...trendMap.entries()]
      .map(([date, totals]) => ({
        date,
        income: formatMinorUnits(totals.income, currency),
        expenses: formatMinorUnits(totals.expenses, currency),
      }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    largestExpenses: topRecords.map((record) => ({
      date: formatDateOnly(record.date),
      category: record.category.name,
      formatted: formatMinorUnits(record.amount, currency),
    })),
  }
}

/**
 * Generates the AI summary for the chosen period. The user confirms nothing
 * here — the summary is shown as text and nothing is ever saved (invariant 5).
 * Like natural language entry there is no fallback: AI off returns 403, over
 * the daily limit 429, and an unusable answer or provider failure 503.
 */
export async function generateInsights(user: PublicUser, input: InsightsInput): Promise<Insight> {
  if (!user.aiEnabled || !user.chatInsightsEnabled) {
    throw new ForbiddenError(
      'Chat and insights are turned off. Turn them on in Settings to use insights.',
      'AI_DISABLED',
    )
  }

  const range = await resolveRange(user.id, input)
  const data = range ? await loadInsightData(user.id, range, user.currency) : null

  if (!range || !data) {
    throw new BadRequestError('There are no records in this period.', 'NO_RECORDS_IN_PERIOD')
  }

  // The daily request is consumed only once the period is known to have data,
  // so a deterministic refusal never costs the user a request.
  await consumeAiRequest(user.id)

  let content: string
  try {
    content = (await completeWithProviders(insightMessages(data, formatDateOnly(new Date()))))
      .content
  } catch {
    throw new ServiceUnavailableError(AI_BUSY_MESSAGE, 'AI_BUSY')
  }

  const parsed = extractJsonObject(content)
  const answer = parsed ? answerSchema.safeParse(parsed) : null

  if (!answer?.success) {
    throw new ServiceUnavailableError(AI_BUSY_MESSAGE, 'AI_BUSY')
  }

  return {
    summary: answer.data.summary,
    period: { from: range.from, to: range.to },
  }
}
