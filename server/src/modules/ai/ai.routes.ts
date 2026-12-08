import { Router } from 'express'
import { errorResponse, jsonBody, registry, successResponse } from '../../openapi/registry.js'
import { requireAuth, requireUser } from '../auth/auth.middleware.js'
import { chatInputSchema, chatResponseSchema } from './ai.schema.js'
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
