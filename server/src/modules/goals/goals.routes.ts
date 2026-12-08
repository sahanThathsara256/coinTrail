import { Router } from 'express'
import { errorResponse, jsonBody, registry, successResponse } from '../../openapi/registry.js'
import { messageResponseSchema } from '../auth/auth.schema.js'
import { requireAuth, requireUser } from '../auth/auth.middleware.js'
import {
  goalIdParamsSchema,
  goalInputSchema,
  goalListResponseSchema,
  goalResponseSchema,
} from './goals.schema.js'
import { createGoal, deleteGoal, listGoals, updateGoal } from './goals.service.js'

export const goalsRouter = Router()

goalsRouter.get('/', requireAuth, async (req, res) => {
  const goals = await listGoals(requireUser(req).id)

  res.json({ data: { goals } })
})

goalsRouter.post('/', requireAuth, async (req, res) => {
  const input = goalInputSchema.parse(req.body)
  const goal = await createGoal(requireUser(req).id, input)

  res.status(201).json({ data: { goal } })
})

goalsRouter.patch('/:id', requireAuth, async (req, res) => {
  const { id } = goalIdParamsSchema.parse(req.params)
  const input = goalInputSchema.parse(req.body)
  const goal = await updateGoal(requireUser(req).id, id, input)

  res.json({ data: { goal } })
})

goalsRouter.delete('/:id', requireAuth, async (req, res) => {
  const { id } = goalIdParamsSchema.parse(req.params)
  await deleteGoal(requireUser(req).id, id)

  res.json({ data: { message: 'Goal deleted.' } })
})

registry.registerPath({
  method: 'get',
  path: '/api/goals',
  tags: ['Goals'],
  summary: 'List the signed-in user savings goals with progress',
  security: [{ cookieAuth: [] }],
  responses: {
    200: successResponse('The savings goals', goalListResponseSchema),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/goals',
  tags: ['Goals'],
  summary: 'Create a savings goal',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(goalInputSchema) },
  responses: {
    201: successResponse('Goal created', goalResponseSchema),
    400: errorResponse('The input failed validation'),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'patch',
  path: '/api/goals/{id}',
  tags: ['Goals'],
  summary: 'Update a savings goal',
  security: [{ cookieAuth: [] }],
  request: { params: goalIdParamsSchema, body: jsonBody(goalInputSchema) },
  responses: {
    200: successResponse('Goal updated', goalResponseSchema),
    400: errorResponse('The input failed validation'),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The goal does not exist'),
  },
})

registry.registerPath({
  method: 'delete',
  path: '/api/goals/{id}',
  tags: ['Goals'],
  summary: 'Delete a savings goal',
  security: [{ cookieAuth: [] }],
  request: { params: goalIdParamsSchema },
  responses: {
    200: successResponse('Goal deleted', messageResponseSchema),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The goal does not exist'),
  },
})
