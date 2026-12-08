import { Router } from 'express'
import { errorResponse, jsonBody, registry, successResponse } from '../../openapi/registry.js'
import { messageResponseSchema } from '../auth/auth.schema.js'
import { requireAuth, requireUser } from '../auth/auth.middleware.js'
import {
  recurringActionInputSchema,
  recurringConfirmResponseSchema,
  recurringIdParamsSchema,
  recurringListResponseSchema,
  recurringQuerySchema,
  recurringRuleInputSchema,
  recurringRuleResponseSchema,
} from './recurring.schema.js'
import {
  confirmRecurringRule,
  createRecurringRule,
  deleteRecurringRule,
  listRecurringRules,
  skipRecurringRule,
  updateRecurringRule,
} from './recurring.service.js'

export const recurringRouter = Router()

recurringRouter.get('/', requireAuth, async (req, res) => {
  const query = recurringQuerySchema.parse(req.query)
  const result = await listRecurringRules(requireUser(req).id, query.today)

  res.json({ data: result })
})

recurringRouter.post('/', requireAuth, async (req, res) => {
  const input = recurringRuleInputSchema.parse(req.body)
  const rule = await createRecurringRule(requireUser(req).id, input)

  res.status(201).json({ data: { rule } })
})

recurringRouter.patch('/:id', requireAuth, async (req, res) => {
  const { id } = recurringIdParamsSchema.parse(req.params)
  const input = recurringRuleInputSchema.parse(req.body)
  const rule = await updateRecurringRule(requireUser(req).id, id, input)

  res.json({ data: { rule } })
})

recurringRouter.delete('/:id', requireAuth, async (req, res) => {
  const { id } = recurringIdParamsSchema.parse(req.params)
  await deleteRecurringRule(requireUser(req).id, id)

  res.json({ data: { message: 'Recurring expense deleted.' } })
})

recurringRouter.post('/:id/confirm', requireAuth, async (req, res) => {
  const { id } = recurringIdParamsSchema.parse(req.params)
  const input = recurringActionInputSchema.parse(req.body ?? {})
  const result = await confirmRecurringRule(requireUser(req).id, id, input.today)

  res.json({ data: result })
})

recurringRouter.post('/:id/skip', requireAuth, async (req, res) => {
  const { id } = recurringIdParamsSchema.parse(req.params)
  const input = recurringActionInputSchema.parse(req.body ?? {})
  const rule = await skipRecurringRule(requireUser(req).id, id, input.today)

  res.json({ data: { rule } })
})

registry.registerPath({
  method: 'get',
  path: '/api/recurring',
  tags: ['Recurring'],
  summary: 'List recurring expenses with due state and the subscription monthly total',
  security: [{ cookieAuth: [] }],
  request: { query: recurringQuerySchema },
  responses: {
    200: successResponse('The recurring expenses', recurringListResponseSchema),
    400: errorResponse('The query failed validation'),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/recurring',
  tags: ['Recurring'],
  summary: 'Create a recurring expense',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(recurringRuleInputSchema) },
  responses: {
    201: successResponse('Recurring expense created', recurringRuleResponseSchema),
    400: errorResponse('The input failed validation or the category is not an expense category'),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The category does not exist'),
  },
})

registry.registerPath({
  method: 'patch',
  path: '/api/recurring/{id}',
  tags: ['Recurring'],
  summary: 'Update a recurring expense',
  security: [{ cookieAuth: [] }],
  request: { params: recurringIdParamsSchema, body: jsonBody(recurringRuleInputSchema) },
  responses: {
    200: successResponse('Recurring expense updated', recurringRuleResponseSchema),
    400: errorResponse('The input failed validation or the category is not an expense category'),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The recurring expense or category does not exist'),
  },
})

registry.registerPath({
  method: 'delete',
  path: '/api/recurring/{id}',
  tags: ['Recurring'],
  summary: 'Delete a recurring expense',
  security: [{ cookieAuth: [] }],
  request: { params: recurringIdParamsSchema },
  responses: {
    200: successResponse('Recurring expense deleted', messageResponseSchema),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The recurring expense does not exist'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/recurring/{id}/confirm',
  tags: ['Recurring'],
  summary: 'Confirm a due recurring expense and create its record',
  security: [{ cookieAuth: [] }],
  request: { params: recurringIdParamsSchema, body: jsonBody(recurringActionInputSchema) },
  responses: {
    200: successResponse('The record was created', recurringConfirmResponseSchema),
    400: errorResponse('The input failed validation or the item is not due'),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The recurring expense does not exist'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/recurring/{id}/skip',
  tags: ['Recurring'],
  summary: 'Skip a due recurring expense without creating a record',
  security: [{ cookieAuth: [] }],
  request: { params: recurringIdParamsSchema, body: jsonBody(recurringActionInputSchema) },
  responses: {
    200: successResponse('The recurring expense was skipped', recurringRuleResponseSchema),
    400: errorResponse('The input failed validation or the item is not due'),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The recurring expense does not exist'),
  },
})
