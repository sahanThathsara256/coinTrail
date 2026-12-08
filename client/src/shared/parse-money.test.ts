import { describe, expect, it } from 'vitest'
import { currencyFractionDigits, formatMoneyInput, parseMoney } from './parse-money'

describe('parseMoney', () => {
  it('converts a typed amount into the smallest unit', () => {
    expect(parseMoney('12.34', 'USD')).toBe(1234)
    expect(parseMoney('12.3', 'USD')).toBe(1230)
    expect(parseMoney('12', 'USD')).toBe(1200)
    expect(parseMoney('1,234.50', 'USD')).toBe(123450)
    expect(parseMoney('1500', 'JPY')).toBe(1500)
  })

  it('rejects amounts that do not fit the currency', () => {
    expect(parseMoney('12.345', 'USD')).toBeNull()
    expect(parseMoney('12.5', 'JPY')).toBeNull()
    expect(parseMoney('abc', 'USD')).toBeNull()
    expect(parseMoney('12.', 'USD')).toBeNull()
    expect(parseMoney('-12', 'USD')).toBeNull()
    expect(parseMoney('', 'USD')).toBeNull()
  })

  it('reads the currency fraction digits', () => {
    expect(currencyFractionDigits('USD')).toBe(2)
    expect(currencyFractionDigits('JPY')).toBe(0)
  })

  it('formats minor units back into amount input text', () => {
    expect(formatMoneyInput(1234, 'USD')).toBe('12.34')
    expect(formatMoneyInput(1200, 'USD')).toBe('12.00')
    expect(formatMoneyInput(1500, 'JPY')).toBe('1500')
  })
})
