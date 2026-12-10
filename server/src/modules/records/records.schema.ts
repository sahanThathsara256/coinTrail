import { z } from '../../openapi/zod.js'
import { categorySchema, recordTypeSchema } from '../categories/categories.schema.js'

export const recordSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    description: z.string().nullable(),
    notes: z.string().nullable(),
    tags: z.array(z.string()),
    amount: z.number().int(),
    type: recordTypeSchema,
    date: z.iso.date(),
    category: categorySchema,
    deletedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .openapi('Record')

export const recordListResponseSchema = z
  .object({
    records: z.array(recordSchema),
  })
  .openapi('RecordListResponse')

export const recordResponseSchema = z
  .object({
    record: recordSchema,
  })
  .openapi('RecordResponse')

export const recordWarningTypeSchema = z
  .enum(['UNUSUAL_SPENDING', 'DUPLICATE'])
  .openapi('RecordWarningType')

export const recordWarningSchema = z
  .object({
    type: recordWarningTypeSchema,
    message: z.string(),
  })
  .openapi('RecordWarning')

export const recordCreateResponseSchema = z
  .object({
    record: recordSchema,
    warnings: z.array(recordWarningSchema),
  })
  .openapi('RecordCreateResponse')

export const recordInputSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter a title.').max(120, 'Use 120 characters or fewer.'),
    description: z.string().trim().max(500, 'Use 500 characters or fewer.').optional().nullable(),
    notes: z.string().trim().max(2000, 'Use 2000 characters or fewer.').optional().nullable(),
    tags: z.array(z.string().trim().min(1).max(30)).max(10, 'Use 10 tags or fewer.').optional(),
    amount: z.number().int().positive('Enter an amount greater than zero.'),
    type: recordTypeSchema,
    date: z.iso.date('Enter a valid date.'),
    categoryId: z.string().min(1, 'Choose a category.'),
  })
  .openapi('RecordInput')

export const listRecordsQuerySchema = z
  .object({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    type: recordTypeSchema.optional(),
    categoryId: z.string().min(1).optional(),
    search: z.string().trim().max(200).optional(),
    tag: z.string().trim().max(30).optional(),
    minAmount: z.coerce.number().int().optional(),
    maxAmount: z.coerce.number().int().optional(),
    trashed: z.enum(['true', 'false']).optional(),
  })
  .openapi('ListRecordsQuery')

export const recordIdParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .openapi('RecordIdParams')

export type RecordResponse = z.infer<typeof recordSchema>
export type RecordInput = z.infer<typeof recordInputSchema>
export type ListRecordsQuery = z.infer<typeof listRecordsQuerySchema>
export type RecordWarningType = z.infer<typeof recordWarningTypeSchema>
export type RecordWarning = z.infer<typeof recordWarningSchema>
export type RecordCreateResponse = z.infer<typeof recordCreateResponseSchema>
