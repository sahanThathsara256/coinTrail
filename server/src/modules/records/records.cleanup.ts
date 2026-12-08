import { logger } from '../../shared/logger.js'
import { purgeExpiredRecords } from './records.service.js'

const DAY_MS = 24 * 60 * 60 * 1000

export async function runRecordCleanup(now = new Date()): Promise<number> {
  try {
    const removed = await purgeExpiredRecords(now)

    if (removed > 0) {
      logger.info({ removed }, 'Removed records that spent 30 days in the trash')
    }

    return removed
  } catch (error) {
    logger.error({ err: error }, 'Record cleanup failed')
    return 0
  }
}

/** Runs once at startup and then once a day, per `architecture.md`. */
export function startRecordCleanup(): NodeJS.Timeout {
  void runRecordCleanup()

  const timer = setInterval(() => {
    void runRecordCleanup()
  }, DAY_MS)

  timer.unref()
  return timer
}
