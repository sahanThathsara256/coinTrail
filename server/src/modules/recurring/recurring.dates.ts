import type { RecurringFrequency } from '../../generated/prisma/client.js'
import { DAY_MS } from '../../shared/date-only.js'

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
}

/**
 * Adds whole intervals to an anchor date. Monthly and yearly steps keep the anchor day where
 * possible and clamp to the last day of the month (for example Jan 31 + 1 month = Feb 28).
 */
export function addFrequency(anchor: Date, frequency: RecurringFrequency, steps = 1): Date {
  if (frequency === 'WEEKLY') {
    return new Date(anchor.getTime() + steps * 7 * DAY_MS)
  }

  const years = frequency === 'YEARLY' ? steps : 0
  const months = frequency === 'MONTHLY' ? steps : 0
  const targetYear = anchor.getUTCFullYear() + years
  const targetMonth = anchor.getUTCMonth() + months
  const day = Math.min(anchor.getUTCDate(), daysInMonth(targetYear, targetMonth))

  return new Date(Date.UTC(targetYear, targetMonth, day))
}

/**
 * Finds the first occurrence strictly after `today`, counting from the stored due date rather than
 * from each intermediate occurrence so a clamped month does not drift permanently.
 */
export function nextFutureDueDate(dueDate: Date, frequency: RecurringFrequency, today: Date): Date {
  let steps = 1
  let next = addFrequency(dueDate, frequency, steps)

  while (next.getTime() <= today.getTime()) {
    steps += 1
    next = addFrequency(dueDate, frequency, steps)
  }

  return next
}

/** Converts a rule amount to an exact monthly cost in minor units. */
export function monthlyAmount(amount: number, frequency: RecurringFrequency): number {
  if (frequency === 'WEEKLY') {
    return Math.round((amount * 52) / 12)
  }

  if (frequency === 'YEARLY') {
    return Math.round(amount / 12)
  }

  return amount
}
