import { z } from '../../openapi/zod.js'

export const goalSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    targetAmount: z.number().int(),
    savedAmount: z.number().int(),
    remaining: z.number().int(),
    percent: z.number(),
    targetDate: z.iso.date().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .openapi('Goal')

export const goalListResponseSchema = z
  .object({
    goals: z.array(goalSchema),
  })
  .openapi('GoalListResponse')

export const goalResponseSchema = z
  .object({
    goal: goalSchema,
  })
  .openapi('GoalResponse')

export const goalInputSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a name.').max(120, 'Use 120 characters or fewer.'),
    targetAmount: z.number().int().positive('Enter a target greater than zero.'),
    savedAmount: z.number().int().min(0, 'The saved amount cannot be negative.').optional(),
    targetDate: z.iso.date('Enter a valid date.').optional().nullable(),
  })
  .openapi('GoalInput')

export const goalIdParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .openapi('GoalIdParams')

export type GoalInput = z.infer<typeof goalInputSchema>
export type GoalResponse = z.infer<typeof goalSchema>
