import { z } from 'zod'
import type { Category } from '../../generated/prisma/client.js'
import { prisma } from '../../shared/prisma.js'
import type { PublicUser } from '../auth/auth.schema.js'
import { ensureDefaultCategories } from '../categories/categories.service.js'
import { completeWithProviders, type AiChatMessage } from './ai.providers.js'
import type { CategorizeInput, CategorySuggestion } from './ai.schema.js'
import { consumeAiRequest } from './ai.service.js'

/**
 * Simple keyword rules are the final backup for categorizing. They only point at
 * the predefined category names, so the match still resolves against the user's
 * own category rows. The order decides which category wins when several match.
 */
const keywordRules: ReadonlyArray<{ pattern: RegExp; category: string }> = [
  { pattern: /\bsalary\b|\bpayroll\b|\bpaycheck\b|\bwages?\b/, category: 'Salary' },
  { pattern: /\bfreelance\b|\binvoice\b|\bconsult/, category: 'Freelance' },
  { pattern: /\bgift\b|\bpresent\b|\bbirthday\b/, category: 'Gift' },
  {
    pattern:
      /\bcoffee\b|\bcafe|\brestaurant\b|\blunch\b|\bdinner\b|\bbreakfast\b|\bgrocer|\bsupermarket\b|\bfood\b|\bsnack\b|\bpizza\b|\btakeaway\b/,
    category: 'Food',
  },
  {
    pattern:
      /\buber\b|\btaxi\b|\bbus\b|\btrain\b|\bmetro\b|\bfuel\b|\bpetrol\b|\bgas\b|\bparking\b|\btoll\b|\bflight\b/,
    category: 'Transport',
  },
  {
    pattern: /\brent\b|\belectricity\b|\bwater bill\b|\binternet\b|\butility|\bphone bill\b/,
    category: 'Bills',
  },
  {
    pattern: /\bnetflix\b|\bspotify\b|\bsubscription\b|\bhulu\b|\bprime\b/,
    category: 'Subscriptions',
  },
  {
    pattern:
      /\bmovie\b|\bcinema\b|\bconcert\b|\bgame\b|\bgaming\b|\btheatre\b|\btheater\b|\btheme park\b/,
    category: 'Entertainment',
  },
  {
    pattern: /\bdoctor\b|\bdentist\b|\bpharmacy\b|\bmedicine\b|\bhospital\b|\bclinic\b|\bgym\b/,
    category: 'Health',
  },
  {
    pattern: /\bbook\b|\btuition\b|\bcourse\b|\bschool\b|\buniversity\b|\btextbook\b|\bclass\b/,
    category: 'Education',
  },
  {
    pattern: /\bclothes\b|\bclothing\b|\bshoes\b|\bamazon\b|\bmall\b|\bshopping\b/,
    category: 'Shopping',
  },
  { pattern: /\bsavings\b/, category: 'Savings' },
]

const answerSchema = z.object({ category: z.string().trim().min(1).max(60) })

function recordText(input: CategorizeInput): string {
  return `${input.title} ${input.description ?? ''}`.trim()
}

function matchKeywordCategory(text: string, categories: Category[]): Category | null {
  const haystack = text.toLowerCase()

  for (const rule of keywordRules) {
    if (!rule.pattern.test(haystack)) {
      continue
    }

    const match = categories.find(
      (category) => category.name.toLowerCase() === rule.category.toLowerCase(),
    )

    if (match) {
      return match
    }
  }

  return null
}

function toSuggestion(
  category: Category | null,
  source: CategorySuggestion['source'],
): CategorySuggestion | null {
  return category ? { categoryId: category.id, categoryName: category.name, source } : null
}

function parseCategoryAnswer(content: string): string | null {
  let text = content.trim()
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)

  if (fenced?.[1]) {
    text = fenced[1].trim()
  }

  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')

  if (start === -1 || end <= start) {
    return null
  }

  try {
    return answerSchema.parse(JSON.parse(text.slice(start, end + 1))).category
  } catch {
    return null
  }
}

/**
 * Builds the categorize request. Only the record's own text and the category
 * names are sent; the user's name, email, and every other field stay on the server.
 */
function categorizeMessages(input: CategorizeInput, categoryNames: string[]): AiChatMessage[] {
  return [
    {
      role: 'system',
      content: [
        "You are CoinTrail's category assistant. Pick one category for the user's record.",
        `The record is an ${input.type === 'EXPENSE' ? 'expense' : 'income'}.`,
        'Reply with JSON only, using this shape:',
        '{"category":"one category name from the list"}',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `Record text: ${recordText(input)}`,
        `Categories: ${categoryNames.join(', ')}`,
        'Choose exactly one category name from the list.',
      ].join('\n'),
    },
  ]
}

/**
 * Suggests one of the user's own categories for a record the user is about to
 * save. Nothing is saved here; the client shows the suggestion for confirmation.
 *
 * Auto-categorize falls back to keyword rules when the providers fail, when the
 * answer cannot be used, or when the daily limit was already reached, so a
 * suggestion is still available without AI. When the user turned AI off there
 * is no suggestion at all.
 */
export async function suggestCategory(
  user: PublicUser,
  input: CategorizeInput,
): Promise<CategorySuggestion | null> {
  if (!user.aiEnabled) {
    return null
  }

  await ensureDefaultCategories(user.id)

  const categories = await prisma.category.findMany({
    where: { userId: user.id, type: input.type },
  })

  if (categories.length === 0) {
    return null
  }

  const keywordFallback = (): CategorySuggestion | null =>
    toSuggestion(matchKeywordCategory(recordText(input), categories), 'KEYWORD')

  try {
    await consumeAiRequest(user.id)
  } catch {
    return keywordFallback()
  }

  let content: string
  try {
    content = (
      await completeWithProviders(
        categorizeMessages(
          input,
          categories.map((category) => category.name),
        ),
      )
    ).content
  } catch {
    return keywordFallback()
  }

  const suggestedName = parseCategoryAnswer(content)

  if (suggestedName) {
    const normalized = suggestedName.toLowerCase()
    const match = categories.find((category) => category.name.toLowerCase() === normalized)

    if (match) {
      return { categoryId: match.id, categoryName: match.name, source: 'AI' }
    }
  }

  return keywordFallback()
}
