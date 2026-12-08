import { z } from '../../openapi/zod.js'
import { categorySchema } from '../categories/categories.schema.js'
import { recordSchema } from '../records/records.schema.js'

export const recurringFrequencySchema = z
  .enum(['WEEKLY', 'MONTHLY', 'YEARLY'])
  .openapi('RecurringFrequency')

export const recurringRuleSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    amount: z.number().int(),
    frequency: recurringFrequencySchema,
    nextDueDate: z.iso.date(),
    isSubscription: z.boolean(),
    category: categorySchema,
    monthlyAmount: z.number().int(),
    isDue: z.boolean(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .openapi('RecurringRule')

export const recurringListResponseSchema = z
  .object({
    today: z.iso.date(),
    rules: z.array(recurringRuleSchema),
    dueCount: z.number().int(),
    subscriptionMonthlyTotal: z.number().int(),
  })
  .openapi('RecurringListResponse')

export const recurringRuleResponseSchema = z
  .object({
    rule: recurringRuleSchema,
  })
  .openapi('RecurringRuleResponse')

export const recurringConfirmResponseSchema = z
  .object({
    rule: recurringRuleSchema,
    record: recordSchema,
  })
  .openapi('RecurringConfirmResponse')

export const recurringRuleInputSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter a title.').max(120, 'Use 120 characters or fewer.'),
    amount: z.number().int().positive('Enter an amount greater than zero.'),
    categoryId: z.string().min(1, 'Choose a category.'),
    frequency: recurringFrequencySchema,
    nextDueDate: z.iso.date('Enter a valid date.'),
    isSubscription: z.boolean(),
  })
  .openapi('RecurringRuleInput')

export const recurringQuerySchema = z
  .object({
    today: z.iso.date().optional(),
  })
  .openapi('RecurringQuery')

export const recurringActionInputSchema = z
  .object({
    today: z.iso.date('Enter a valid date.').optional(),
  })
  .openapi('RecurringActionInput')

export const recurringIdParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .openapi('RecurringIdParams')

export type RecurringFrequencyValue = z.infer<typeof recurringFrequencySchema>
export type RecurringRuleInput = z.infer<typeof recurringRuleInputSchema>
export type RecurringRuleResponse = z.infer<typeof recurringRuleSchema>
export type RecurringListResponse = z.infer<typeof recurringListResponseSchema>
export type RecurringQuery = z.infer<typeof recurringQuerySchema>
export type RecurringActionInput = z.infer<typeof recurringActionInputSchema>
