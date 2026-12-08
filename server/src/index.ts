import { createApp } from './app.js'
import { startRecordCleanup } from './modules/records/records.cleanup.js'
import { config } from './shared/config.js'
import { logger } from './shared/logger.js'
import { prisma } from './shared/prisma.js'

const app = createApp()

const server = app.listen(config.port, () => {
  logger.info({ port: config.port, environment: config.nodeEnv }, 'CoinTrail API listening')
  startRecordCleanup()
})

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutting down')

  server.close(() => {
    void prisma
      .$disconnect()
      .catch((error: unknown) => logger.error({ err: error }, 'Could not disconnect Prisma'))
      .finally(() => process.exit(0))
  })
}

process.on('SIGINT', () => {
  void shutdown('SIGINT')
})

process.on('SIGTERM', () => {
  void shutdown('SIGTERM')
})
