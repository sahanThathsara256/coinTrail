import { Router } from 'express'
import { errorResponse, jsonBody, registry, successResponse } from '../../openapi/registry.js'
import { requireAuth, requireUser } from '../auth/auth.middleware.js'
import { messageResponseSchema } from '../auth/auth.schema.js'
import {
  categoryIdParamsSchema,
  categoryInputSchema,
  categoryListResponseSchema,
  categoryResponseSchema,
  categoryUpdateSchema,
} from './categories.schema.js'
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from './categories.service.js'

export const categoriesRouter = Router()

categoriesRouter.get('/', requireAuth, async (req, res) => {
  const categories = await listCategories(requireUser(req).id)
  res.json({ data: { categories } })
})

categoriesRouter.post('/', requireAuth, async (req, res) => {
  const input = categoryInputSchema.parse(req.body)
  const category = await createCategory(requireUser(req).id, input)

  res.status(201).json({ data: { category } })
})

categoriesRouter.patch('/:id', requireAuth, async (req, res) => {
  const { id } = categoryIdParamsSchema.parse(req.params)
  const input = categoryUpdateSchema.parse(req.body)
  const category = await updateCategory(requireUser(req).id, id, input)

  res.json({ data: { category } })
})

categoriesRouter.delete('/:id', requireAuth, async (req, res) => {
  const { id } = categoryIdParamsSchema.parse(req.params)
  await deleteCategory(requireUser(req).id, id)

  res.json({ data: { message: 'Category deleted.' } })
})

registry.registerPath({
  method: 'get',
  path: '/api/categories',
  tags: ['Categories'],
  summary: 'List the predefined and custom categories for the signed-in user',
  security: [{ cookieAuth: [] }],
  responses: {
    200: successResponse('The categories for this user', categoryListResponseSchema),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/categories',
  tags: ['Categories'],
  summary: 'Create a custom category for the signed-in user',
  security: [{ cookieAuth: [] }],
  request: { body: jsonBody(categoryInputSchema) },
  responses: {
    201: successResponse('Category created', categoryResponseSchema),
    400: errorResponse('Validation failed'),
    401: errorResponse('Not signed in or the access token expired'),
    409: errorResponse('A category with this name already exists for this type'),
  },
})

registry.registerPath({
  method: 'patch',
  path: '/api/categories/{id}',
  tags: ['Categories'],
  summary: 'Rename a custom category',
  security: [{ cookieAuth: [] }],
  request: {
    params: categoryIdParamsSchema,
    body: jsonBody(categoryUpdateSchema),
  },
  responses: {
    200: successResponse('Category updated', categoryResponseSchema),
    400: errorResponse('Validation failed'),
    401: errorResponse('Not signed in or the access token expired'),
    403: errorResponse('Predefined categories cannot be changed'),
    404: errorResponse('Category not found'),
    409: errorResponse('A category with this name already exists for this type'),
  },
})

registry.registerPath({
  method: 'delete',
  path: '/api/categories/{id}',
  tags: ['Categories'],
  summary: 'Delete a custom category that is not in use',
  security: [{ cookieAuth: [] }],
  request: { params: categoryIdParamsSchema },
  responses: {
    200: successResponse('Category deleted', messageResponseSchema),
    401: errorResponse('Not signed in or the access token expired'),
    403: errorResponse('Predefined categories cannot be deleted'),
    404: errorResponse('Category not found'),
    409: errorResponse('Records or recurring rules still use this category'),
  },
})
