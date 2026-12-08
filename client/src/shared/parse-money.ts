const formatterCache = new Map<string, Intl.NumberFormat>()

/** How many decimal places a currency uses (for example 2 for USD, 0 for JPY). */
export function currencyFractionDigits(currency: string, locale = 'en-US'): number {
  const cacheKey = `${locale}:${currency}`
  let formatter = formatterCache.get(cacheKey)

  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: 'currency', currency })
    formatterCache.set(cacheKey, formatter)
  }

  return formatter.resolvedOptions().maximumFractionDigits ?? 2
}

/**
 * Converts a typed amount such as "12.34" into whole minor units (1234).
 * Returns null when the text is not a valid amount for the currency.
 */
export function parseMoney(value: string, currency: string, locale = 'en-US'): number | null {
  const digits = currencyFractionDigits(currency, locale)
  const normalized = value.trim().replace(/,/g, '')

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null
  }

  const [whole, fraction = ''] = normalized.split('.')

  if (!whole || fraction.length > digits) {
    return null
  }

  const minorUnits = Number(`${whole}${fraction.padEnd(digits, '0')}`)

  return Number.isSafeInteger(minorUnits) ? minorUnits : null
}

/** Turns whole minor units back into the plain text used by amount inputs. */
export function formatMoneyInput(minorUnits: number, currency: string, locale = 'en-US'): string {
  const digits = currencyFractionDigits(currency, locale)

  if (digits === 0) {
    return String(minorUnits)
  }

  const scale = 10 ** digits
  const whole = Math.trunc(minorUnits / scale)
  const fraction = Math.abs(minorUnits % scale)

  return `${whole}.${String(fraction).padStart(digits, '0')}`
}
