import { describe, expect, it } from 'vitest'
import { buildTrend } from './report-data'

describe('buildTrend', () => {
  it('returns one point per day for periods up to 31 days', () => {
    const points = buildTrend(
      [{ date: '2026-12-01', income: 100_000, expenses: 25_000 }],
      '2026-12-01',
      '2026-12-03',
    )

    expect(points).toHaveLength(3)
    expect(points[0]).toEqual({ label: 'Dec 1', income: 100_000, expenses: 25_000 })
    expect(points[1]).toEqual({ label: 'Dec 2', income: 0, expenses: 0 })
    expect(points[2]).toEqual({ label: 'Dec 3', income: 0, expenses: 0 })
  })

  it('groups longer periods into weeks starting on Monday', () => {
    const points = buildTrend(
      [
        { date: '2026-12-01', income: 100_000, expenses: 0 },
        { date: '2026-12-06', income: 0, expenses: 20_000 },
        { date: '2026-12-08', income: 0, expenses: 5_000 },
      ],
      '2026-12-01',
      '2027-01-15',
    )

    expect(points[0]).toEqual({ label: 'Nov 30', income: 100_000, expenses: 20_000 })
    expect(points[1]).toEqual({ label: 'Dec 7', income: 0, expenses: 5_000 })
  })

  it('groups periods longer than 180 days by month', () => {
    const points = buildTrend(
      [
        { date: '2026-01-05', income: 100_000, expenses: 0 },
        { date: '2026-01-20', income: 0, expenses: 40_000 },
      ],
      '2026-01-01',
      '2026-12-31',
    )

    expect(points).toHaveLength(12)
    expect(points[0]).toEqual({ label: 'January 2026', income: 100_000, expenses: 40_000 })
    expect(points[11]).toEqual({ label: 'December 2026', income: 0, expenses: 0 })
  })

  it('returns no points without a range or entries', () => {
    expect(buildTrend([])).toEqual([])
  })
})
