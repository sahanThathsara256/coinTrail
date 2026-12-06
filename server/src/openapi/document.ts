import { OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi'
import { registry } from './registry.js'

export function buildOpenApiDocument() {
  const generator = new OpenApiGeneratorV31(registry.definitions)

  return generator.generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'CoinTrail API',
      version: '0.1.0',
      description:
        'REST API for CoinTrail. All success responses use { data } and errors use { error }.',
    },
    servers: [{ url: '/', description: 'Current server' }],
  })
}
