import { loadApiConfig } from '@strategy-builder/config'
import { createBufferedLogger } from '@strategy-builder/test-helpers'

import { buildApiApp } from '../../src/app.js'
import { createDatabaseClient } from '../../src/plugins/database.js'
import { getTestDatabaseUrl } from './database.js'

export async function createIntegrationTestApp() {
  const { logger, readOutput } = createBufferedLogger('api-integration')
  const database = createDatabaseClient(getTestDatabaseUrl(), logger)
  const config = loadApiConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'debug',
    API_HOST: '127.0.0.1',
    API_PORT: '3100',
    POSTGRES_HOST: '127.0.0.1',
    POSTGRES_PORT: '5433',
    POSTGRES_DB: 'strategy_builder_api_test',
    POSTGRES_USER: 'strategy_builder',
    POSTGRES_PASSWORD: 'strategy_builder',
    DATABASE_URL: getTestDatabaseUrl(),
  })
  const app = await buildApiApp({
    config,
    database,
    logger,
  })

  return {
    app,
    database,
    readLogs: readOutput,
  }
}
