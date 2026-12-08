import { Router } from 'express'
import { errorResponse, jsonBody, registry, successResponse } from '../../openapi/registry.js'
import { messageResponseSchema } from '../auth/auth.schema.js'
import { requireAuth, requireUser } from '../auth/auth.middleware.js'
import { listBudgetAlerts, markAllBudgetAlertsRead, markBudgetAlertRead } from './budgets.alerts.js'
import {
  budgetAlertIdParamsSchema,
  budgetAlertListSchema,
  budgetAlertPreferenceInputSchema,
  budgetAmountInputSchema,
  budgetPeriodInputSchema,
  budgetQuerySchema,
  budgetSummarySchema,
  categoryBudgetParamsSchema,
} from './budgets.schema.js'
import {
  deleteCategoryBudget,
  deleteOverallBudget,
  getBudgetSummary,
  setBudgetAlertPreference,
  setBudgetPeriod,
  setCategoryBudget,
  setOverallBudget,
} from './budgets.service.js'

export const budgetsRouter = Router()

budgetsRouter.get('/', requireAuth, async (req, res) => {
  const query = budgetQuerySchema.parse(req.query)
  const summary = await getBudgetSummary(requireUser(req).id, query)

  res.json({ data: summary })
})

budgetsRouter.put('/period', requireAuth, async (req, res) => {
  const input = budgetPeriodInputSchema.parse(req.body)
  const summary = await setBudgetPeriod(requireUser(req).id, input.period)

  res.json({ data: summary })
})

budgetsRouter.put('/overall', requireAuth, async (req, res) => {
  const input = budgetAmountInputSchema.parse(req.body)
  const summary = await setOverallBudget(requireUser(req).id, input.amount)

  res.json({ data: summary })
})

budgetsRouter.delete('/overall', requireAuth, async (req, res) => {
  const summary = await deleteOverallBudget(requireUser(req).id)

  res.json({ data: summary })
})

budgetsRouter.put('/categories/:categoryId', requireAuth, async (req, res) => {
  const { categoryId } = categoryBudgetParamsSchema.parse(req.params)
  const input = budgetAmountInputSchema.parse(req.body)
  const summary = await setCategoryBudget(requireUser(req).id, categoryId, input.amount)

  res.json({ data: summary })
})

budgetsRouter.delete('/categories/:categoryId', requireAuth, async (req, res) => {
  const { categoryId } = categoryBudgetParamsSchema.parse(req.params)
  const summary = await deleteCategoryBudget(requireUser(req).id, categoryId)

  res.json({ data: summary })
})

budgetsRouter.put('/preferences', requireAuth, async (req, res) => {
  const input = budgetAlertPreferenceInputSchema.parse(req.body)
  await setBudgetAlertPreference(requireUser(req).id, input.preference)

  res.json({ data: { message: 'Budget alert preferences updated.' } })
})

export const alertsRouter = Router()

alertsRouter.get('/', requireAuth, async (req, res) => {
  const alerts = await listBudgetAlerts(requireUser(req).id)

  res.json({ data: alerts })
})

alertsRouter.post('/read-all', requireAuth, async (req, res) => {
  await markAllBudgetAlertsRead(requireUser(req).id)

  res.json({ data: { message: 'All alerts marked as read.' } })
})

alertsRouter.post('/:id/read', requireAuth, async (req, res) => {
  const { id } = budgetAlertIdParamsSchema.parse(req.params)
  await markBudgetAlertRead(requireUser(req).id, id)

  res.json({ data: { message: 'Alert marked as read.' } })
})

registry.registerPath({
  method: 'get',
  path: '/api/budgets',
  tags: ['Budgets'],
  summary: 'Get the overall and per-category budgets with progress for the current period',
  security: [{ cookieAuth: [] }],
  request: { query: budgetQuerySchema },
  responses: {
    200: successResponse('The budgets and their progress', budgetSummarySchema),
    400: errorResponse('The query failed validation'),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'put',
  path: '/api/budgets/period',
  tags: ['Budgets'],
  summary: 'Change the shared budget period and convert every existing budget amount',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(budgetPeriodInputSchema) },
  responses: {
    200: successResponse('The converted budgets', budgetSummarySchema),
    400: errorResponse('The input failed validation'),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'put',
  path: '/api/budgets/overall',
  tags: ['Budgets'],
  summary: 'Create or replace the overall budget for the current period',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(budgetAmountInputSchema) },
  responses: {
    200: successResponse('The updated budgets', budgetSummarySchema),
    400: errorResponse('The amount failed validation'),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'delete',
  path: '/api/budgets/overall',
  tags: ['Budgets'],
  summary: 'Delete the overall budget',
  security: [{ cookieAuth: [] }],
  responses: {
    200: successResponse('The updated budgets', budgetSummarySchema),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The budget does not exist'),
  },
})

registry.registerPath({
  method: 'put',
  path: '/api/budgets/categories/{categoryId}',
  tags: ['Budgets'],
  summary: 'Create or replace a category budget',
  security: [{ cookieAuth: [] }],
  request: { params: categoryBudgetParamsSchema, body: jsonBody(budgetAmountInputSchema) },
  responses: {
    200: successResponse('The updated budgets', budgetSummarySchema),
    400: errorResponse('The amount failed validation or the category is not an expense category'),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The category does not exist'),
  },
})

registry.registerPath({
  method: 'delete',
  path: '/api/budgets/categories/{categoryId}',
  tags: ['Budgets'],
  summary: 'Delete a category budget',
  security: [{ cookieAuth: [] }],
  request: { params: categoryBudgetParamsSchema },
  responses: {
    200: successResponse('The updated budgets', budgetSummarySchema),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The budget does not exist'),
  },
})

registry.registerPath({
  method: 'put',
  path: '/api/budgets/preferences',
  tags: ['Budgets'],
  summary: 'Choose which budget alert levels are created',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(budgetAlertPreferenceInputSchema) },
  responses: {
    200: successResponse('The preference was saved', messageResponseSchema),
    400: errorResponse('The input failed validation'),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/api/alerts',
  tags: ['Alerts'],
  summary: 'List recent budget alerts and the unread count',
  security: [{ cookieAuth: [] }],
  responses: {
    200: successResponse('The alerts', budgetAlertListSchema),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/alerts/read-all',
  tags: ['Alerts'],
  summary: 'Mark every alert as read',
  security: [{ cookieAuth: [] }],
  responses: {
    200: successResponse('All alerts were marked as read', messageResponseSchema),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/alerts/{id}/read',
  tags: ['Alerts'],
  summary: 'Mark one alert as read',
  security: [{ cookieAuth: [] }],
  request: { params: budgetAlertIdParamsSchema },
  responses: {
    200: successResponse('The alert was marked as read', messageResponseSchema),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The alert does not exist'),
  },
})
