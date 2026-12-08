import { z } from '../../openapi/zod.js'

export const chatToolNameSchema = z
  .enum(['spending_by_category', 'income_vs_expense', 'top_expenses', 'search_records'])
  .openapi('ChatToolName')

export const chatMessageSchema = z
  .object({
    role: z.enum(['USER', 'ASSISTANT']),
    content: z
      .string()
      .trim()
      .min(1, 'Enter a message.')
      .max(2000, 'Use 2000 characters or fewer.'),
  })
  .openapi('ChatMessage')

export const chatInputSchema = z
  .object({
    question: z
      .string()
      .trim()
      .min(1, 'Ask a question about your money.')
      .max(1000, 'Use 1000 characters or fewer.'),
    history: z
      .array(chatMessageSchema)
      .max(10, 'Send 10 messages of history or fewer.')
      .default([]),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine((input) => Boolean(input.from) === Boolean(input.to), {
    message: 'Provide both a from date and a to date, or neither.',
    path: ['from'],
  })
  .openapi('ChatInput')

export const chatPeriodSchema = z
  .object({
    from: z.iso.date().nullable(),
    to: z.iso.date().nullable(),
  })
  .openapi('ChatPeriod')

export const chatResponseSchema = z
  .object({
    answer: z.string(),
    toolsUsed: z.array(chatToolNameSchema),
    period: chatPeriodSchema,
  })
  .openapi('ChatResponse')

export type ChatInput = z.infer<typeof chatInputSchema>
export type ChatMessageInput = z.infer<typeof chatMessageSchema>
export type ChatResponse = z.infer<typeof chatResponseSchema>
