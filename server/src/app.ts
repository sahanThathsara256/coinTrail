import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { pinoHttp } from 'pino-http'
import swaggerUi from 'swagger-ui-express'
import { authRouter } from './modules/auth/auth.routes.js'
import { buildOpenApiDocument } from './openapi/document.js'
import { config } from './shared/config.js'
import { errorHandler, notFoundHandler } from './shared/error-handler.js'
import { logger } from './shared/logger.js'
import { apiRateLimiter } from './shared/rate-limit.js'

export function createApp() {
  const app = express()

  app.set('trust proxy', config.trustProxy)
  app.disable('x-powered-by')

  app.use(helmet())
  app.use(
    cors({
      origin: config.clientOrigin,
      credentials: true,
    }),
  )
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())
  app.use(
    pinoHttp({
      logger,
      autoLogging: {
        ignore: (req) => req.url === '/api/health',
      },
    }),
  )

  app.get('/api/health', (_req, res) => {
    res.json({ data: { status: 'ok' } })
  })

  app.use('/api', apiRateLimiter)
  app.use('/api/auth', authRouter)

  const openApiDocument = buildOpenApiDocument()
  app.get('/openapi.json', (_req, res) => {
    res.json(openApiDocument)
  })
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
