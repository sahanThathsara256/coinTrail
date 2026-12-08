import { prisma } from '../../shared/prisma.js'

export interface SpendingResult {
  byCategory: Map<string, number>
  total: number
}

/** Sums active expense records in a date range, overall and per category. */
export async function spendingByCategory(
  userId: string,
  start: Date,
  end: Date,
): Promise<SpendingResult> {
  const rows = await prisma.record.groupBy({
    by: ['categoryId'],
    where: {
      userId,
      type: 'EXPENSE',
      deletedAt: null,
      date: { gte: start, lte: end },
    },
    _sum: { amount: true },
  })

  const byCategory = new Map<string, number>()
  let total = 0

  for (const row of rows) {
    const amount = row._sum.amount ?? 0
    byCategory.set(row.categoryId, amount)
    total += amount
  }

  return { byCategory, total }
}
