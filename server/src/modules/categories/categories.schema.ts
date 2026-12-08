import { z } from '../../openapi/zod.js'

export const recordTypeSchema = z.enum(['EXPENSE', 'INCOME']).openapi('RecordType')

export const categorySchema = z
  .object({
    id: z.string(),
    name: z.string(),
    type: recordTypeSchema,
    isPredefined: z.boolean(),
  })
  .openapi('Category')

export const categoryListResponseSchema = z
  .object({
    categories: z.array(categorySchema),
  })
  .openapi('CategoryListResponse')

export const categoryInputSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a category name.').max(40, 'Use 40 characters or fewer.'),
    type: recordTypeSchema,
  })
  .openapi('CategoryInput')

export const categoryUpdateSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a category name.').max(40, 'Use 40 characters or fewer.'),
  })
  .openapi('CategoryUpdateInput')

export const categoryIdParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .openapi('CategoryParams')

export const categoryResponseSchema = z
  .object({
    category: categorySchema,
  })
  .openapi('CategoryResponse')

export type CategoryResponse = z.infer<typeof categorySchema>
export type CategoryInput = z.infer<typeof categoryInputSchema>
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>
export type RecordTypeValue = z.infer<typeof recordTypeSchema>
