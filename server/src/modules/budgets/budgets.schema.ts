import { z } from '../../openapi/zod.js'
import { recordTypeSchema } from '../categories/categories.schema.js'

export const budgetPeriodSchema = z.enum(['WEEKLY', 'MONTHLY', 'YEARLY']).openapi('BudgetPeriod')
export const budgetScopeSchema = z.enum(['OVERALL', 'CATEGORY']).openapi('BudgetScope')
export const budgetAlertLevelSchema = z.enum(['EIGHTY', 'HUNDRED']).openapi('BudgetAlertLevel')
export const budgetAlertPreferenceSchema = z
  .enum(['BOTH', 'EIGHTY', 'HUNDRED'])
  .openapi('BudgetAlertPreference')

/**
 * A separate component name is used here because a nullable `Category` reference would make the
 * generated `Category` type itself nullable in the client.
 */
const budgetCategorySchema = z
  .object({
    id: z.string(),
    name: z.string(),
    type: recordTypeSchema,
    isPredefined: z.boolean(),
  })
  .openapi('BudgetCategory')

export const budgetSchema = z
  .object({
    id: z.string(),
    scope: budgetScopeSchema,
    category: budgetCategorySchema.nullable(),
    amount: z.number().int(),
    spent: z.number().int(),
    remaining: z.number().int(),
    percent: z.number(),
  })
  .openapi('Budget')

export const budgetSummarySchema = z
  .object({
    budgetPeriod: budgetPeriodSchema,
    period: z.object({
      start: z.iso.date(),
      end: z.iso.date(),
    }),
    budgets: z.array(budgetSchema),
  })
  .openapi('BudgetSummary')

export const budgetAmountInputSchema = z
  .object({
    amount: z.number().int().positive('Enter an amount greater than zero.'),
  })
  .openapi('BudgetAmountInput')

export const budgetPeriodInputSchema = z
  .object({
    period: budgetPeriodSchema,
  })
  .openapi('BudgetPeriodInput')

export const budgetAlertPreferenceInputSchema = z
  .object({
    preference: budgetAlertPreferenceSchema,
  })
  .openapi('BudgetAlertPreferenceInput')

export const budgetQuerySchema = z
  .object({
    today: z.iso.date().optional(),
  })
  .openapi('BudgetQuery')

export const categoryBudgetParamsSchema = z
  .object({
    categoryId: z.string().min(1),
  })
  .openapi('CategoryBudgetParams')

export const budgetAlertSchema = z
  .object({
    id: z.string(),
    level: budgetAlertLevelSchema,
    periodStart: z.iso.date(),
    isRead: z.boolean(),
    createdAt: z.iso.datetime(),
    budget: z.object({
      id: z.string(),
      scope: budgetScopeSchema,
      amount: z.number().int(),
      category: budgetCategorySchema.nullable(),
    }),
  })
  .openapi('BudgetAlert')

export const budgetAlertListSchema = z
  .object({
    alerts: z.array(budgetAlertSchema),
    unreadCount: z.number().int(),
  })
  .openapi('BudgetAlertList')

export const budgetAlertIdParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .openapi('BudgetAlertIdParams')

export type BudgetPeriodValue = z.infer<typeof budgetPeriodSchema>
export type BudgetAlertPreferenceValue = z.infer<typeof budgetAlertPreferenceSchema>
export type BudgetQuery = z.infer<typeof budgetQuerySchema>
export type BudgetSummary = z.infer<typeof budgetSummarySchema>
export type BudgetResponse = z.infer<typeof budgetSchema>
export type BudgetAlertList = z.infer<typeof budgetAlertListSchema>
export type BudgetAlertLevelValue = z.infer<typeof budgetAlertLevelSchema>
