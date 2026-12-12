import { z } from '../../openapi/zod.js'
import { recordTypeSchema } from '../categories/categories.schema.js'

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

export const suggestionSourceSchema = z.enum(['AI', 'KEYWORD']).openapi('SuggestionSource')

export const categorySuggestionSchema = z
  .object({
    categoryId: z.string(),
    categoryName: z.string(),
    source: suggestionSourceSchema,
  })
  .openapi('CategorySuggestion')

export const categorizeInputSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter a title.').max(120, 'Use 120 characters or fewer.'),
    description: z.string().trim().max(500, 'Use 500 characters or fewer.').optional().nullable(),
    type: recordTypeSchema,
  })
  .openapi('CategorizeInput')

export const categorizeResponseSchema = z
  .object({
    suggestion: categorySuggestionSchema.nullable(),
  })
  .openapi('CategorizeResponse')

export const draftRecordInputSchema = z
  .object({
    sentence: z
      .string()
      .trim()
      .min(1, 'Describe the record in a short sentence.')
      .max(500, 'Use 500 characters or fewer.'),
  })
  .openapi('DraftRecordInput')

export const recordDraftSchema = z
  .object({
    title: z.string().min(1).max(120),
    amount: z.number().int().positive(),
    type: recordTypeSchema,
    date: z.iso.date(),
    categoryId: z.string().nullable(),
    categoryName: z.string().nullable(),
  })
  .openapi('RecordDraft')

export const draftRecordResponseSchema = z
  .object({
    draft: recordDraftSchema,
  })
  .openapi('DraftRecordResponse')

export const insightsInputSchema = z
  .object({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine((input) => Boolean(input.from) === Boolean(input.to), {
    message: 'Provide both a from date and a to date, or neither.',
    path: ['from'],
  })
  .openapi('InsightsInput')

export const insightPeriodSchema = z
  .object({
    from: z.iso.date().nullable(),
    to: z.iso.date().nullable(),
  })
  .openapi('InsightPeriod')

export const insightSchema = z
  .object({
    summary: z.string().min(1).max(4000),
    period: insightPeriodSchema,
  })
  .openapi('Insight')

export const insightsResponseSchema = z
  .object({
    insight: insightSchema,
  })
  .openapi('InsightsResponse')

export type ChatInput = z.infer<typeof chatInputSchema>
export type ChatMessageInput = z.infer<typeof chatMessageSchema>
export type ChatResponse = z.infer<typeof chatResponseSchema>
export type SuggestionSource = z.infer<typeof suggestionSourceSchema>
export type CategorySuggestion = z.infer<typeof categorySuggestionSchema>
export type CategorizeInput = z.infer<typeof categorizeInputSchema>
export type CategorizeResponse = z.infer<typeof categorizeResponseSchema>
export type DraftRecordInput = z.infer<typeof draftRecordInputSchema>
export type RecordDraft = z.infer<typeof recordDraftSchema>
export type DraftRecordResponse = z.infer<typeof draftRecordResponseSchema>
export type InsightsInput = z.infer<typeof insightsInputSchema>
export type Insight = z.infer<typeof insightSchema>
export type InsightsResponse = z.infer<typeof insightsResponseSchema>
