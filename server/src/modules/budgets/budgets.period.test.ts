import { describe, expect, it } from 'vitest'
import { convertAmount, daysInPeriod, formatDateOnly, periodRange } from './budgets.period.js'

function reference(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`)
}

describe('budget periods', () => {
  it('uses Monday to Sunday for weekly periods', () => {
    const { start, end } = periodRange('WEEKLY', reference('2026-12-08'))

    expect(formatDateOnly(start)).toBe('2026-12-07')
    expect(formatDateOnly(end)).toBe('2026-12-13')
  })

  it('uses the exact month and year boundaries', () => {
    const month = periodRange('MONTHLY', reference('2026-12-08'))
    expect(formatDateOnly(month.start)).toBe('2026-12-01')
    expect(formatDateOnly(month.end)).toBe('2026-12-31')

    const year = periodRange('YEARLY', reference('2026-12-08'))
    expect(formatDateOnly(year.start)).toBe('2026-01-01')
    expect(formatDateOnly(year.end)).toBe('2026-12-31')
  })

  it('counts the real days in the current month and year', () => {
    expect(daysInPeriod('WEEKLY', reference('2026-12-08'))).toBe(7)
    expect(daysInPeriod('MONTHLY', reference('2026-12-08'))).toBe(31)
    expect(daysInPeriod('YEARLY', reference('2026-12-08'))).toBe(365)
    expect(daysInPeriod('YEARLY', reference('2028-12-08'))).toBe(366)
  })

  it('converts between periods using the exact days', () => {
    const date = reference('2026-12-08')

    expect(convertAmount(31_000, 'MONTHLY', 'WEEKLY', date)).toBe(7_000)
    expect(convertAmount(7_000, 'WEEKLY', 'MONTHLY', date)).toBe(31_000)
    expect(convertAmount(31_000, 'MONTHLY', 'YEARLY', date)).toBe(365_000)
    expect(convertAmount(7_000, 'WEEKLY', 'YEARLY', date)).toBe(365_000)
    expect(convertAmount(365_000, 'YEARLY', 'MONTHLY', date)).toBe(31_000)
    expect(convertAmount(5_000, 'WEEKLY', 'WEEKLY', date)).toBe(5_000)
  })
})
