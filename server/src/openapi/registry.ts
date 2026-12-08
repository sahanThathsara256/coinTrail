import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi'
import type { ZodMediaTypeObject } from '@asteasolutions/zod-to-openapi'
import type { ZodType } from 'zod'
import { z } from './zod.js'

export const registry = new OpenAPIRegistry()

export function jsonBody(schema: ZodMediaTypeObject['schema']) {
  return {
    required: true,
    content: {
      'application/json': { schema },
    },
  }
}

registry.registerComponent('securitySchemes', 'cookieAuth', {
  type: 'apiKey',
  in: 'cookie',
  name: 'ct_access',
})

registry.registerComponent('securitySchemes', 'refreshCookie', {
  type: 'apiKey',
  in: 'cookie',
  name: 'ct_refresh',
})

export const errorResponseSchema = z
  .object({
    error: z.object({
      code: z.string().openapi({ example: 'VALIDATION_ERROR' }),
      message: z.string().openapi({ example: 'Check the highlighted fields and try again.' }),
      details: z.unknown().optional(),
    }),
  })
  .openapi('ErrorResponse')

export function errorResponse(description: string) {
  return {
    description,
    content: {
      'application/json': {
        schema: errorResponseSchema,
      },
    },
  }
}

export function successResponse(description: string, schema: ZodType) {
  return {
    description,
    content: {
      'application/json': {
        schema: z.object({ data: schema }),
      },
    },
  }
}
