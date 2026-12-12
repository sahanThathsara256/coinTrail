import { z } from 'zod'
import { formatDateOnly, parseDateOnly } from '../../shared/date-only.js'
import { ForbiddenError, ServiceUnavailableError } from '../../shared/errors.js'
import { prisma } from '../../shared/prisma.js'
import type { PublicUser } from '../auth/auth.schema.js'
import { ensureDefaultCategories } from '../categories/categories.service.js'
import { completeWithProviders, extractJsonObject, type AiChatMessage } from './ai.providers.js'
import type { DraftRecordInput, RecordDraft } from './ai.schema.js'
import { consumeAiRequest } from './ai.service.js'
import { parseMoneyText } from './ai.tools.js'

const AI_BUSY_MESSAGE = 'AI is busy, try again later.'

const answerSchema = z.object({
  title: z.string().trim().min(1).max(120),
  amountText: z.string().trim().max(20),
  type: z.enum(['EXPENSE', 'INCOME']),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().trim().min(1).max(60),
})

function isPlainDate(value: string): boolean {
  return formatDateOnly(parseDateOnly(value)) === value
}

/**
 * Builds the draft request. Only the typed sentence, the category names, and
 * today's date are sent — the privacy list for natural language entry. The
 * amount comes back as text so the model never does unit math.
 */
function draftMessages(
  input: DraftRecordInput,
  today: string,
  expenseCategories: string[],
  incomeCategories: string[],
): AiChatMessage[] {
  return [
    {
      role: 'system',
      content: [
        "You are CoinTrail's record assistant. Turn the user's sentence into one money record.",
        `Today is ${today}.`,
        'Reply with JSON only, using this shape:',
        '{"title":"short record title","amountText":"350","type":"EXPENSE","date":"YYYY-MM-DD","category":"one category name from the list"}',
        'Rules:',
        '- amountText is digits only with at most two decimal places, no currency symbols or thousand separators.',
        '- Resolve date words such as "yesterday" or "last Friday" against today. Use today when the sentence names no date.',
        '- The type is EXPENSE unless the sentence clearly describes money the user received.',
        '- Pick exactly one category from the list that matches the type.',
        `Expense categories: ${expenseCategories.join(', ')}`,
        `Income categories: ${incomeCategories.join(', ')}`,
      ].join('\n'),
    },
    { role: 'user', content: `Sentence: ${input.sentence}` },
  ]
}

/**
 * Turns a typed sentence into a draft record for the user to confirm in the
 * add-record form. Nothing is saved here (invariant 5); the user confirms by
 * reviewing and saving the pre-filled form.
 *
 * Natural language entry has no keyword fallback: when AI is off the request is
 * refused, over the daily limit it is refused, and when no provider can answer
 * with a usable record the client sees the "AI is busy" message.
 */
export async function draftRecordFromSentence(
  user: PublicUser,
  input: DraftRecordInput,
): Promise<RecordDraft> {
  if (!user.aiEnabled) {
    throw new ForbiddenError(
      'AI is turned off. Turn it on in Settings to draft records from sentences.',
      'AI_DISABLED',
    )
  }

  await consumeAiRequest(user.id)

  await ensureDefaultCategories(user.id)
  const categories = await prisma.category.findMany({
    where: { userId: user.id },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  })

  const today = formatDateOnly(new Date())
  const expenseCategories = categories
    .filter((category) => category.type === 'EXPENSE')
    .map((category) => category.name)
  const incomeCategories = categories
    .filter((category) => category.type === 'INCOME')
    .map((category) => category.name)

  let content: string
  try {
    content = (
      await completeWithProviders(draftMessages(input, today, expenseCategories, incomeCategories))
    ).content
  } catch {
    throw new ServiceUnavailableError(AI_BUSY_MESSAGE, 'AI_BUSY')
  }

  const parsed = extractJsonObject(content)
  const answer = parsed ? answerSchema.safeParse(parsed) : null
  const amount = answer?.success ? parseMoneyText(answer.data.amountText, user.currency) : null

  if (!answer?.success || amount === null || !isPlainDate(answer.data.date)) {
    throw new ServiceUnavailableError(AI_BUSY_MESSAGE, 'AI_BUSY')
  }

  const normalizedCategory = answer.data.category.toLowerCase()
  const category = categories.find(
    (item) => item.type === answer.data.type && item.name.toLowerCase() === normalizedCategory,
  )

  return {
    title: answer.data.title,
    amount,
    type: answer.data.type,
    date: answer.data.date,
    categoryId: category?.id ?? null,
    categoryName: category?.name ?? null,
  }
}
