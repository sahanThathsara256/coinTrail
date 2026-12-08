import { describe, expect, it } from 'vitest'
import { addFrequency, monthlyAmount, nextFutureDueDate } from './recurring.dates.js'

function date(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`)
}

describe('recurring dates', () => {
  it('adds whole intervals from an anchor date', () => {
    expect(addFrequency(date('2026-12-08'), 'WEEKLY', 2).toISOString().slice(0, 10)).toBe(
      '2026-12-22',
    )
    expect(addFrequency(date('2026-01-31'), 'MONTHLY', 1).toISOString().slice(0, 10)).toBe(
      '2026-02-28',
    )
    expect(addFrequency(date('2026-01-31'), 'MONTHLY', 2).toISOString().slice(0, 10)).toBe(
      '2026-03-31',
    )
  })

  it('clamps a leap day when the target year is not a leap year', () => {
    expect(addFrequency(date('2024-02-29'), 'YEARLY', 3).toISOString().slice(0, 10)).toBe(
      '2027-02-28',
    )
  })

  it('finds the next occurrence strictly after today without drifting', () => {
    expect(
      nextFutureDueDate(date('2026-11-02'), 'WEEKLY', date('2026-12-08'))
        .toISOString()
        .slice(0, 10),
    ).toBe('2026-12-14')

    expect(
      nextFutureDueDate(date('2026-01-31'), 'MONTHLY', date('2026-03-01'))
        .toISOString()
        .slice(0, 10),
    ).toBe('2026-03-31')

    expect(
      nextFutureDueDate(date('2026-12-08'), 'MONTHLY', date('2026-12-08'))
        .toISOString()
        .slice(0, 10),
    ).toBe('2027-01-08')
  })

  it('converts subscription amounts to an exact monthly cost', () => {
    expect(monthlyAmount(1_300, 'WEEKLY')).toBe(5_633)
    expect(monthlyAmount(2_000, 'MONTHLY')).toBe(2_000)
    expect(monthlyAmount(12_000, 'YEARLY')).toBe(1_000)
  })
})
