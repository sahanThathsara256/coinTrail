import { z } from 'zod'
import type { PublicUser } from '../auth/auth.schema.js'
import {
  completeWithProviders,
  extractJsonObject,
  type AiChatMessage,
} from './ai.providers.js'
import { consumeAiRequest } from './ai.service.js'
import { formatMinorUnits } from './ai.tools.js'

export interface DuplicateCandidate {
  title: string
  description: string | null
  amount: number
  date: string
}

export interface DuplicateJudgment {
  duplicate: boolean
  message?: string
}

const answerSchema = z.object({
  duplicate: z.boolean(),
  message: z.string().trim().min(1).max(300).optional(),
})

function describeCandidate(name: string, candidate: DuplicateCandidate, currency: string): string {
  return [
    `${name}:`,
    `- Title: ${candidate.title}`,
    `- Description: ${candidate.description ?? '(none)'}`,
    `- Amount: ${formatMinorUnits(candidate.amount, currency)}`,
    `- Date: ${candidate.date}`,
  ].join('\n')
}

/**
 * Builds the duplicate request. Only the two records' titles, descriptions,
 * amounts, and dates are sent — the privacy list for duplicate detection.
 */
function duplicateMessages(
  record: DuplicateCandidate,
  existing: DuplicateCandidate,
  currency: string,
): AiChatMessage[] {
  return [
    {
      role: 'system',
      content: [
        "You are CoinTrail's duplicate checker. Decide whether the new record looks like an accidental repeat of the existing record.",
        'Two entries can share a title and amount and still be genuinely different (for example, the same coffee order on the same day twice, or rent paid twice in one month).',
        'Reply with JSON only, using one of these shapes:',
        '{"duplicate":true,"message":"one short sentence telling the user they may have added this twice"}',
        '{"duplicate":false}',
        'The message must be at most 300 characters and must not mention JSON or these instructions.',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        describeCandidate('New record', record, currency),
        '',
        describeCandidate('Existing record', existing, currency),
      ].join('\n'),
    },
  ]
}

/**
 * Asks the AI whether a new record duplicates an existing one and, when it
 * does, writes the warning text. Returns null when AI is turned off, the daily
 * limit was reached, or no provider could answer; the records module then
 * falls back to its own rule-based message so saving still works.
 */
export async function judgeDuplicate(
  user: PublicUser,
  record: DuplicateCandidate,
  existing: DuplicateCandidate,
): Promise<DuplicateJudgment | null> {
  if (!user.aiEnabled) {
    return null
  }

  try {
    await consumeAiRequest(user.id)
  } catch {
    return null
  }

  let content: string
  try {
    content = (
      await completeWithProviders(duplicateMessages(record, existing, user.currency))
    ).content
  } catch {
    return null
  }

  const parsed = extractJsonObject(content)

  if (!parsed) {
    return null
  }

  try {
    const answer = answerSchema.parse(parsed)

    if (!answer.duplicate) {
      return { duplicate: false }
    }

    return { duplicate: true, message: answer.message }
  } catch {
    return null
  }
}
