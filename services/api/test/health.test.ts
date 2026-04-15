import { describe, expect, it, vi } from 'vitest'

import { loadApiConfig } from '@strategy-builder/config'
import { createBufferedLogger } from '@strategy-builder/test-helpers'

import { buildApiApp } from '../src/app.js'
import type { DatabaseClient } from '../src/plugins/database.js'

const testConfig = loadApiConfig({
  NODE_ENV: 'test',
  LOG_LEVEL: 'debug',
  API_HOST: '127.0.0.1',
  API_PORT: '3100',
  DATABASE_URL: 'postgresql://strategy_builder:strategy_builder@127.0.0.1:5432/strategy_builder',
  POSTGRES_HOST: '127.0.0.1',
  POSTGRES_PORT: '5432',
  POSTGRES_DB: 'strategy_builder',
  POSTGRES_USER: 'strategy_builder',
  POSTGRES_PASSWORD: 'strategy_builder',
})

describe('API health routes', () => {
  it('returns a live health response', async () => {
    const { logger } = createBufferedLogger('api-test')
    const close = vi.fn().mockResolvedValue(undefined)
    const database: DatabaseClient = {
      prisma: {} as never,
      checkReadiness: vi.fn().mockResolvedValue({
        status: 'up',
        checkedAt: new Date().toISOString(),
        latencyMs: 4,
      }),
      close,
    }
    const app = await buildApiApp({
      config: testConfig,
      database,
      logger,
    })

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      service: 'api',
      status: 'ready',
    })

    await app.close()
    expect(close).toHaveBeenCalledOnce()
  })

  it('returns ready when the database is reachable', async () => {
    const { logger } = createBufferedLogger('api-test')
    const database: DatabaseClient = {
      prisma: {} as never,
      checkReadiness: vi.fn().mockResolvedValue({
        status: 'up',
        checkedAt: new Date().toISOString(),
        latencyMs: 2,
      }),
      close: vi.fn().mockResolvedValue(undefined),
    }
    const app = await buildApiApp({
      config: testConfig,
      database,
      logger,
    })

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      service: 'api',
      status: 'ready',
      checks: {
        database: {
          status: 'up',
        },
      },
    })

    await app.close()
  })

  it('returns not ready when the database is unavailable', async () => {
    const { logger } = createBufferedLogger('api-test')
    const database: DatabaseClient = {
      prisma: {} as never,
      checkReadiness: vi.fn().mockResolvedValue({
        status: 'down',
        checkedAt: new Date().toISOString(),
        latencyMs: 11,
        error: 'connection refused',
      }),
      close: vi.fn().mockResolvedValue(undefined),
    }
    const app = await buildApiApp({
      config: testConfig,
      database,
      logger,
    })

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    })

    expect(response.statusCode).toBe(503)
    expect(response.json()).toMatchObject({
      status: 'not_ready',
      checks: {
        database: {
          status: 'down',
          error: 'connection refused',
        },
      },
    })

    await app.close()
  })
})
