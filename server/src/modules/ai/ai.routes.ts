import { Router } from 'express'
import { errorResponse, jsonBody, registry, successResponse } from '../../openapi/registry.js'
import { requireAuth, requireUser } from '../auth/auth.middleware.js'
import {
  categorizeInputSchema,
  categorizeResponseSchema,
  chatInputSchema,
  chatResponseSchema,
  draftRecordInputSchema,
  draftRecordResponseSchema,
  insightsInputSchema,
  insightsResponseSchema,
} from './ai.schema.js'
import { suggestCategory } from './ai.categorize.js'
import { draftRecordFromSentence } from './ai.drafts.js'
import { generateInsights } from './ai.insights.js'
import { askCoinTrail } from './ai.service.js'

export const chatRouter = Router()

chatRouter.post('/', requireAuth, async (req, res) => {
  const input = chatInputSchema.parse(req.body)
  const reply = await askCoinTrail(requireUser(req), input)

  res.json({ data: reply })
})

registry.registerPath({
  method: 'post',
  path: '/api/chat',
  tags: ['AI'],
  summary: 'Ask a question about the signed-in user’s own records',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(chatInputSchema) },
  responses: {
    200: successResponse('The answer and the tools that were used', chatResponseSchema),
    400: errorResponse('Validation failed'),
    401: errorResponse('Not signed in or the access token expired'),
    403: errorResponse('AI features or chat and insights are turned off in Settings'),
    429: errorResponse('The daily AI request limit was reached'),
    503: errorResponse('AI is busy, try again later'),
  },
})

export const aiRouter = Router()

aiRouter.post('/categorize', requireAuth, async (req, res) => {
  const input = categorizeInputSchema.parse(req.body)
  const suggestion = await suggestCategory(requireUser(req), input)

  res.json({ data: { suggestion } })
})

aiRouter.post('/draft', requireAuth, async (req, res) => {
  const input = draftRecordInputSchema.parse(req.body)
  const draft = await draftRecordFromSentence(requireUser(req), input)

  res.json({ data: { draft } })
})

aiRouter.post('/insights', requireAuth, async (req, res) => {
  const input = insightsInputSchema.parse(req.body)
  const insight = await generateInsights(requireUser(req), input)

  res.json({ data: { insight } })
})

registry.registerPath({
  method: 'post',
  path: '/api/ai/categorize',
  tags: ['AI'],
  summary: 'Suggest one of the user’s own categories for a record about to be saved',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(categorizeInputSchema) },
  responses: {
    200: successResponse(
      'The suggestion to confirm, or null when there is none',
      categorizeResponseSchema,
    ),
    400: errorResponse('Validation failed'),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/ai/draft',
  tags: ['AI'],
  summary: 'Turn a typed sentence into a draft record for the user to confirm',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(draftRecordInputSchema) },
  responses: {
    200: successResponse(
      'The draft record to confirm in the add-record form',
      draftRecordResponseSchema,
    ),
    400: errorResponse('Validation failed'),
    401: errorResponse('Not signed in or the access token expired'),
    403: errorResponse('AI is turned off in Settings'),
    429: errorResponse('The daily AI request limit was reached'),
    503: errorResponse('AI is busy, try again later'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/ai/insights',
  tags: ['AI'],
  summary: 'Generate an AI summary of the records in the chosen time period',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(insightsInputSchema) },
  responses: {
    200: successResponse(
      'The AI summary of the period, with the period it used',
      insightsResponseSchema,
    ),
    400: errorResponse('Validation failed or there are no records in this period'),
    401: errorResponse('Not signed in or the access token expired'),
    403: errorResponse('AI features or chat and insights are turned off in Settings'),
    429: errorResponse('The daily AI request limit was reached'),
    503: errorResponse('AI is busy, try again later'),
  },
})
