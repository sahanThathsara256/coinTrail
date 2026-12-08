const DAY_MS = 24 * 60 * 60 * 1000

export { DAY_MS }

/** Parses an ISO `YYYY-MM-DD` string into a UTC date with no time. */
export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`)
}

/** Formats a date as the plain `YYYY-MM-DD` value used by the API. */
export function formatDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10)
}

export function todayDateOnly(now = new Date()): string {
  return now.toISOString().slice(0, 10)
}
