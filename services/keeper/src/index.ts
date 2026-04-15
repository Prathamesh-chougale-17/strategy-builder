import { loadKeeperConfig } from '@strategy-builder/config'
import { createServiceLogger } from '@strategy-builder/logger'

import type { DatabaseProbe } from './adapters/database.js'
import { createKeeperDatabaseProbe } from './adapters/database.js'
import { createNoopStrategyEvaluator } from './evaluator/noop-evaluator.js'
import { registerGracefulShutdown } from './graceful-shutdown.js'
import { createHeartbeatJob } from './jobs/heartbeat.js'

async function start(): Promise<void> {
  let database: DatabaseProbe | undefined
  let logger: ReturnType<typeof createServiceLogger> | undefined
  let heartbeatJob: ReturnType<typeof createHeartbeatJob> | undefined

  try {
    const config = loadKeeperConfig(process.env)
    logger = createServiceLogger({
      service: 'keeper',
      level: config.LOG_LEVEL,
      environment: config.NODE_ENV,
    })
    database = createKeeperDatabaseProbe(config.DATABASE_URL, logger)
    const evaluator = createNoopStrategyEvaluator()
    heartbeatJob = createHeartbeatJob({
      database,
      evaluator,
      heartbeatLogEvery: config.KEEPER_HEARTBEAT_LOG_EVERY,
      logger,
      pollIntervalMs: config.KEEPER_POLL_INTERVAL_MS,
    })

    registerGracefulShutdown(async (signal) => {
      logger?.info({ signal }, 'Shutting down keeper service')
      await heartbeatJob?.stop()
      await database?.close()
      logger?.info('Keeper service stopped')
    })

    logger.info(
      {
        pollIntervalMs: config.KEEPER_POLL_INTERVAL_MS,
        heartbeatLogEvery: config.KEEPER_HEARTBEAT_LOG_EVERY,
      },
      'Keeper service started',
    )

    heartbeatJob.start()
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown startup error'

    logger?.fatal(
      {
        error: message,
      },
      'Keeper service failed to start',
    )
    if (!logger) {
      console.error('Keeper service failed to start', message)
    }

    await heartbeatJob?.stop()
    await database?.close()
    process.exitCode = 1
  }
}

void start()
