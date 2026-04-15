import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import type { ApiConfig } from '@strategy-builder/config'
import type { AppLogger } from '@strategy-builder/logger'
import type { FastifyInstance, FastifyTypeProviderDefault, RawServerDefault } from 'fastify'
import type { IncomingMessage, ServerResponse } from 'node:http'

type ApiFastifyInstance = FastifyInstance<
  RawServerDefault,
  IncomingMessage,
  ServerResponse<IncomingMessage>,
  AppLogger,
  FastifyTypeProviderDefault
>

function allowsOrigin(config: ApiConfig, origin: string | undefined): boolean {
  if (!origin) {
    return true
  }

  if (config.API_ALLOWED_ORIGINS.includes('*')) {
    return true
  }

  return config.API_ALLOWED_ORIGINS.includes(origin)
}

export function mutationRateLimitConfig(config: ApiConfig) {
  return {
    rateLimit: {
      max: config.API_MUTATION_RATE_LIMIT_MAX,
      timeWindow: config.API_RATE_LIMIT_WINDOW,
    },
  }
}

export async function setupSecurity(app: ApiFastifyInstance, config: ApiConfig): Promise<void> {
  app.addHook('onRequest', (request, reply, next) => {
    const origin = request.headers.origin

    if (!allowsOrigin(config, origin)) {
      request.log.warn(
        {
          origin,
          requestId: request.id,
        },
        'Rejected request from disallowed origin',
      )
      void reply.code(403).send({
        requestId: request.id,
        error: {
          code: 'FORBIDDEN',
          message: 'Origin is not allowed',
        },
      })
      return
    }

    next()
  })

  await app.register(cors, {
    credentials: false,
    origin: config.API_ALLOWED_ORIGINS.includes('*') ? true : config.API_ALLOWED_ORIGINS,
  })

  await app.register(rateLimit, {
    global: true,
    max: config.API_RATE_LIMIT_MAX,
    timeWindow: config.API_RATE_LIMIT_WINDOW,
    errorResponseBuilder: (request) => ({
      requestId: request.id,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please retry after the rate limit window resets.',
      },
    }),
  })
}
