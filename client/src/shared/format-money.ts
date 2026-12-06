const formatterCache = new Map<string, Intl.NumberFormat>()

/**
 * Formats a whole amount in the currency's smallest unit (for example cents).
 * Money is never stored as a floating-point number; the division here is for display only.
 */
export function formatMoney(minorUnits: number, currency: string, locale = 'en-US'): string {
  if (!Number.isInteger(minorUnits)) {
    throw new Error('Money must be an integer in the smallest currency unit.')
  }

  const cacheKey = `${locale}:${currency}`
  let formatter = formatterCache.get(cacheKey)

  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: 'currency', currency })
    formatterCache.set(cacheKey, formatter)
  }

  const fractionDigits = formatter.resolvedOptions().maximumFractionDigits ?? 2
  return formatter.format(minorUnits / 10 ** fractionDigits)
}
