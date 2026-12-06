import { describe, expect, it } from 'vitest'
import { formatMoney } from './format-money'

describe('formatMoney', () => {
  it('formats whole minor units as a currency amount', () => {
    expect(formatMoney(123_456, 'USD')).toBe('$1,234.56')
    expect(formatMoney(0, 'USD')).toBe('$0.00')
    expect(formatMoney(-500, 'USD')).toBe('-$5.00')
  })

  it('rejects fractional minor units', () => {
    expect(() => formatMoney(12.5, 'USD')).toThrow(/integer/i)
  })
})
