export const CURRENCY_CODES = [
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'NZD',
  'JPY',
  'CNY',
  'INR',
  'LKR',
  'SGD',
  'CHF',
  'SEK',
  'NOK',
  'DKK',
  'BRL',
  'MXN',
  'ZAR',
  'NGN',
  'AED',
] as const

const currencyNames = new Intl.DisplayNames(['en'], { type: 'currency' })

export function currencyLabel(code: string): string {
  try {
    return `${code} — ${currencyNames.of(code) ?? code}`
  } catch {
    return code
  }
}

export const THEME_OPTIONS = [
  { value: 'SYSTEM', label: 'Follow the device' },
  { value: 'LIGHT', label: 'Light' },
  { value: 'DARK', label: 'Dark' },
] as const

export const ALERT_OPTIONS = [
  { value: 'BOTH', label: 'At 80% and 100%' },
  { value: 'EIGHTY', label: 'At 80% only' },
  { value: 'HUNDRED', label: 'At 100% only' },
] as const

export const AI_PRIVACY_NOTICE =
  'CoinTrail never sends your name or email to an AI provider. Each feature sends only the data it needs, and every AI request is checked against these settings.'
