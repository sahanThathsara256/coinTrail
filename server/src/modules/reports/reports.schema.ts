import { z } from '../../openapi/zod.js'

export const reportTotalsSchema = z
  .object({
    income: z.number().int(),
    expenses: z.number().int(),
    net: z.number().int(),
    recordCount: z.number().int(),
  })
  .openapi('ReportTotals')

export const reportComparisonMetricSchema = z
  .object({
    current: z.number().int(),
    previous: z.number().int(),
    change: z.number().int(),
    percentChange: z.number().nullable(),
  })
  .openapi('ReportComparisonMetric')

export const reportComparisonSchema = z
  .object({
    income: reportComparisonMetricSchema,
    expenses: reportComparisonMetricSchema,
    net: reportComparisonMetricSchema,
  })
  .openapi('ReportComparison')

export const reportCategorySchema = z
  .object({
    categoryId: z.string(),
    name: z.string(),
    amount: z.number().int(),
    percent: z.number(),
  })
  .openapi('ReportCategory')

export const reportDailyEntrySchema = z
  .object({
    date: z.iso.date(),
    income: z.number().int(),
    expenses: z.number().int(),
  })
  .openapi('ReportDailyEntry')

export const reportPeriodSchema = z
  .object({
    start: z.iso.date().nullable(),
    end: z.iso.date().nullable(),
  })
  .openapi('ReportPeriod')

export const reportSchema = z
  .object({
    period: reportPeriodSchema,
    previousPeriod: reportPeriodSchema.nullable(),
    totals: reportTotalsSchema,
    previousTotals: reportTotalsSchema.nullable(),
    comparison: reportComparisonSchema.nullable(),
    byCategory: z.array(reportCategorySchema),
    daily: z.array(reportDailyEntrySchema),
  })
  .openapi('Report')

export const reportQuerySchema = z
  .object({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .openapi('ReportQuery')

export type ReportQuery = z.infer<typeof reportQuerySchema>
export type ReportResponse = z.infer<typeof reportSchema>
export type ReportTotals = z.infer<typeof reportTotalsSchema>
