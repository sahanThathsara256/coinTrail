import { Router } from 'express'
import { errorResponse, jsonBody, registry, successResponse } from '../../openapi/registry.js'
import { messageResponseSchema } from '../auth/auth.schema.js'
import { requireAuth, requireUser } from '../auth/auth.middleware.js'
import {
  listRecordsQuerySchema,
  recordCreateResponseSchema,
  recordIdParamsSchema,
  recordInputSchema,
  recordListResponseSchema,
  recordResponseSchema,
} from './records.schema.js'
import {
  createRecord,
  listRecords,
  restoreRecord,
  softDeleteRecord,
  updateRecord,
} from './records.service.js'

export const recordsRouter = Router()

recordsRouter.get('/', requireAuth, async (req, res) => {
  const query = listRecordsQuerySchema.parse(req.query)
  const records = await listRecords(requireUser(req).id, query)

  res.json({ data: { records } })
})

recordsRouter.post('/', requireAuth, async (req, res) => {
  const input = recordInputSchema.parse(req.body)
  const { record, warnings } = await createRecord(requireUser(req), input)

  res.status(201).json({ data: { record, warnings } })
})

recordsRouter.patch('/:id', requireAuth, async (req, res) => {
  const { id } = recordIdParamsSchema.parse(req.params)
  const input = recordInputSchema.parse(req.body)
  const record = await updateRecord(requireUser(req).id, id, input)

  res.json({ data: { record } })
})

recordsRouter.delete('/:id', requireAuth, async (req, res) => {
  const { id } = recordIdParamsSchema.parse(req.params)
  await softDeleteRecord(requireUser(req).id, id)

  res.json({ data: { message: 'Record moved to the trash.' } })
})

recordsRouter.post('/:id/restore', requireAuth, async (req, res) => {
  const { id } = recordIdParamsSchema.parse(req.params)
  const record = await restoreRecord(requireUser(req).id, id)

  res.json({ data: { record } })
})

registry.registerPath({
  method: 'get',
  path: '/api/records',
  tags: ['Records'],
  summary: 'List the signed-in user records, including the trash when asked',
  security: [{ cookieAuth: [] }],
  request: { query: listRecordsQuerySchema },
  responses: {
    200: successResponse('The records that match the filters', recordListResponseSchema),
    400: errorResponse('The filters failed validation'),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/records',
  tags: ['Records'],
  summary:
    'Create an expense or income record, with unusual spending and duplicate warnings when they apply',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(recordInputSchema) },
  responses: {
    201: successResponse(
      'Record created, with any warnings for the user',
      recordCreateResponseSchema,
    ),
    400: errorResponse('The input failed validation or the category does not belong to the user'),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'patch',
  path: '/api/records/{id}',
  tags: ['Records'],
  summary: 'Replace the editable fields of a record',
  security: [{ cookieAuth: [] }],
  request: { params: recordIdParamsSchema, body: jsonBody(recordInputSchema) },
  responses: {
    200: successResponse('Record updated', recordResponseSchema),
    400: errorResponse('The input failed validation or the category does not belong to the user'),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The record does not exist'),
  },
})

registry.registerPath({
  method: 'delete',
  path: '/api/records/{id}',
  tags: ['Records'],
  summary: 'Move a record to the trash',
  security: [{ cookieAuth: [] }],
  request: { params: recordIdParamsSchema },
  responses: {
    200: successResponse('Record moved to the trash', messageResponseSchema),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The record does not exist'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/records/{id}/restore',
  tags: ['Records'],
  summary: 'Restore a record from the trash',
  security: [{ cookieAuth: [] }],
  request: { params: recordIdParamsSchema },
  responses: {
    200: successResponse('Record restored', recordResponseSchema),
    401: errorResponse('Not signed in or the access token expired'),
    404: errorResponse('The record is not in the trash'),
  },
})
