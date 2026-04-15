import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { loadApiConfig, type ApiConfig } from '@strategy-builder/config'
import { createBufferedLogger } from '@strategy-builder/test-helpers'

import { buildApiApp } from '../src/app.js'
import type { DatabaseClient } from '../src/plugins/database.js'

const baseEnv = {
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
}

const ErrorResponseSchema = z.object({
  requestId: z.string().trim().min(1),
  error: z.object({
    code: z.string().trim().min(1),
    message: z.string().trim().min(1),
  }),
})

function createDatabase(): DatabaseClient {
  return {
    prisma: {} as never,
    checkReadiness: vi.fn().mockResolvedValue({
      status: 'up',
      checkedAt: new Date().toISOString(),
      latencyMs: 1,
    }),
    close: vi.fn().mockResolvedValue(undefined),
  }
}

async function createApp(config: ApiConfig) {
  const { logger } = createBufferedLogger('api-security-test')
  const database = createDatabase()
  const app = await buildApiApp({
    config,
    database,
    logger,
  })

  return {
    app,
    database,
  }
}

describe('API security controls', () => {
  it('allows configured browser origins and emits CORS headers', async () => {
    const { app } = await createApp(
      loadApiConfig({
        ...baseEnv,
        API_ALLOWED_ORIGINS: 'https://app.example.test',
      }),
    )

    const response = await app.inject({
      method: 'GET',
      url: '/health',
      headers: {
        origin: 'https://app.example.test',
      },
    })

    expect(response.statusCode).toBe(200)
    expect(response.headers['access-control-allow-origin']).toBe('https://app.example.test')

    await app.close()
  })

  it('rejects disallowed browser origins with the standard error envelope', async () => {
    const { app } = await createApp(
      loadApiConfig({
        ...baseEnv,
        API_ALLOWED_ORIGINS: 'https://app.example.test',
      }),
    )

    const response = await app.inject({
      method: 'GET',
      url: '/health',
      headers: {
        origin: 'https://evil.example.test',
      },
    })

    const body = ErrorResponseSchema.parse(response.json())

    expect(response.statusCode).toBe(403)
    expect(body.requestId).toHaveLength(36)
    expect(body.error).toEqual({
      code: 'FORBIDDEN',
      message: 'Origin is not allowed',
    })

    await app.close()
  })

  it('rate limits repeated API requests', async () => {
    const { app } = await createApp(
      loadApiConfig({
        ...baseEnv,
        API_RATE_LIMIT_MAX: '2',
        API_RATE_LIMIT_WINDOW: '1 minute',
      }),
    )

    expect((await app.inject({ method: 'GET', url: '/health' })).statusCode).toBe(200)
    expect((await app.inject({ method: 'GET', url: '/health' })).statusCode).toBe(200)

    const limited = await app.inject({
      method: 'GET',
      url: '/health',
    })

    const body = ErrorResponseSchema.parse(limited.json())

    expect(limited.statusCode).toBe(429)
    expect(body.requestId).toHaveLength(36)
    expect(body.error.code).toBe('RATE_LIMITED')

    await app.close()
  })

  it('applies stricter rate limits to mutating routes', async () => {
    const { app } = await createApp(
      loadApiConfig({
        ...baseEnv,
        API_RATE_LIMIT_MAX: '100',
        API_MUTATION_RATE_LIMIT_MAX: '1',
        API_RATE_LIMIT_WINDOW: '1 minute',
      }),
    )

    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/strategies',
          payload: {},
        })
      ).statusCode,
    ).toBe(400)

    const limited = await app.inject({
      method: 'POST',
      url: '/strategies',
      payload: {},
    })

    const body = ErrorResponseSchema.parse(limited.json())

    expect(limited.statusCode).toBe(429)
    expect(body.error.code).toBe('RATE_LIMITED')

    await app.close()
  })

  it('rejects oversized request payloads without leaking internals', async () => {
    const { app } = await createApp(
      loadApiConfig({
        ...baseEnv,
        API_BODY_LIMIT_BYTES: '1024',
      }),
    )

    const response = await app.inject({
      method: 'POST',
      url: '/strategies',
      headers: {
        'content-type': 'application/json',
      },
      payload: {
        filler: 'x'.repeat(2_048),
      },
    })

    const body = ErrorResponseSchema.parse(response.json())

    expect(response.statusCode).toBe(413)
    expect(body.requestId).toHaveLength(36)
    expect(body.error).toEqual({
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request payload is too large',
    })

    await app.close()
  })
})
