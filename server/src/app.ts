import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { pinoHttp } from 'pino-http'
import swaggerUi from 'swagger-ui-express'
import { categorizeRouter, chatRouter } from './modules/ai/ai.routes.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { budgetsRouter, alertsRouter } from './modules/budgets/budgets.routes.js'
import { categoriesRouter } from './modules/categories/categories.routes.js'
import { goalsRouter } from './modules/goals/goals.routes.js'
import { recordsRouter } from './modules/records/records.routes.js'
import { recurringRouter } from './modules/recurring/recurring.routes.js'
import { reportsRouter } from './modules/reports/reports.routes.js'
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
  app.use('/api/categories', categoriesRouter)
  app.use('/api/records', recordsRouter)
  app.use('/api/budgets', budgetsRouter)
  app.use('/api/alerts', alertsRouter)
  app.use('/api/goals', goalsRouter)
  app.use('/api/recurring', recurringRouter)
  app.use('/api/reports', reportsRouter)
  app.use('/api/chat', chatRouter)
  app.use('/api/ai', categorizeRouter)

  const openApiDocument = buildOpenApiDocument()
  app.get('/openapi.json', (_req, res) => {
    res.json(openApiDocument)
  })
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
