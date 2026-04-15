import 'dotenv/config'

import { loadApiConfig } from '@strategy-builder/config'
import { createServiceLogger } from '@strategy-builder/logger'

import { buildApiApp } from './app.js'
import type { DatabaseClient } from './plugins/database.js'
import { createDatabaseClient } from './plugins/database.js'
import { registerGracefulShutdown } from './plugins/graceful-shutdown.js'

async function start(): Promise<void> {
  let database: DatabaseClient | undefined
  let app: Awaited<ReturnType<typeof buildApiApp>> | undefined
  let logger: ReturnType<typeof createServiceLogger> | undefined

  try {
    const config = loadApiConfig(process.env)
    logger = createServiceLogger({
      service: 'api',
      level: config.LOG_LEVEL,
      environment: config.NODE_ENV,
    })
    database = createDatabaseClient(config.DATABASE_URL, logger)
    const readiness = await database.checkReadiness()
    if (readiness.status === 'down') {
      throw new Error(`Database is not ready: ${readiness.error ?? 'unknown readiness failure'}`)
    }

    app = await buildApiApp({
      config,
      database,
      logger,
    })

    registerGracefulShutdown(async (signal) => {
      logger?.info({ signal }, 'Shutting down API service')
      await app?.close()
      logger?.info('API service stopped')
    })

    await app.listen({
      host: config.API_HOST,
      port: config.API_PORT,
    })

    logger.info(
      {
        deploymentStage: config.DEPLOYMENT_STAGE,
        host: config.API_HOST,
        network: config.ALGO_NETWORK,
        port: config.API_PORT,
      },
      'API service listening',
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown startup error'

    logger?.fatal(
      {
        error: message,
      },
      'API service failed to start',
    )
    if (!logger) {
      console.error('API service failed to start', message)
    }

    if (app) {
      await app.close()
    } else if (database) {
      await database.close()
    }

    process.exitCode = 1
  }
}

void start()
