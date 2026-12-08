import { describe, expect, it } from 'vitest'
import { isPeriodPreset, resolveTimePeriod } from './time-period'

const today = '2026-12-08'

describe('resolveTimePeriod', () => {
  it('resolves Today, Last 7 days, and This week', () => {
    expect(resolveTimePeriod('TODAY', today)).toEqual({ from: today, to: today })
    expect(resolveTimePeriod('LAST_7_DAYS', today)).toEqual({
      from: '2026-12-02',
      to: '2026-12-08',
    })
    // 2026-12-08 is a Tuesday, so the week runs Monday to Sunday.
    expect(resolveTimePeriod('THIS_WEEK', today)).toEqual({
      from: '2026-12-07',
      to: '2026-12-13',
    })
  })

  it('resolves This month, Last month, and This year with full calendar ranges', () => {
    expect(resolveTimePeriod('THIS_MONTH', today)).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    })
    expect(resolveTimePeriod('LAST_MONTH', today)).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
    })
    expect(resolveTimePeriod('THIS_YEAR', today)).toEqual({
      from: '2026-01-01',
      to: '2026-12-31',
    })
  })

  it('handles month and year boundaries', () => {
    expect(resolveTimePeriod('LAST_MONTH', '2026-01-15')).toEqual({
      from: '2025-12-01',
      to: '2025-12-31',
    })
    expect(resolveTimePeriod('LAST_MONTH', '2024-03-10')).toEqual({
      from: '2024-02-01',
      to: '2024-02-29',
    })
  })

  it('leaves All time unbounded', () => {
    expect(resolveTimePeriod('ALL_TIME', today)).toEqual({})
  })

  it('accepts a valid custom range and rejects a missing or reversed one', () => {
    expect(resolveTimePeriod('CUSTOM', today, '2026-12-01', '2026-12-15')).toEqual({
      from: '2026-12-01',
      to: '2026-12-15',
    })
    expect(resolveTimePeriod('CUSTOM', today, '2026-12-01', '')).toEqual({})
    expect(resolveTimePeriod('CUSTOM', today, '2026-12-20', '2026-12-01')).toEqual({})
  })
})

describe('isPeriodPreset', () => {
  it('recognizes known presets', () => {
    expect(isPeriodPreset('THIS_MONTH')).toBe(true)
    expect(isPeriodPreset('CUSTOM')).toBe(true)
    expect(isPeriodPreset('LAST_YEAR')).toBe(false)
    expect(isPeriodPreset(null)).toBe(false)
  })
})
