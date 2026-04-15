import type { IncomingMessage, ServerResponse } from 'node:http'

import type { AppLogger } from '@strategy-builder/logger'
import type { FastifyInstance, FastifyTypeProviderDefault, RawServerDefault } from 'fastify'
import { AppError } from '../errors/app-error.js'

type ApiFastifyInstance = FastifyInstance<
  RawServerDefault,
  IncomingMessage,
  ServerResponse<IncomingMessage>,
  AppLogger,
  FastifyTypeProviderDefault
>

export function setupErrorHandler(app: ApiFastifyInstance): void {
  app.setNotFoundHandler((request, reply) => {
    void reply.code(404).send({
      requestId: request.id,
      error: {
        code: 'NOT_FOUND',
        message: `Route ${request.method} ${request.url} was not found`,
      },
    })
  })

  app.setErrorHandler((error, request, reply) => {
    const handledError = toAppError(error)
    const logLevel = handledError.statusCode >= 500 ? 'error' : 'warn'

    request.log[logLevel](
      {
        code: handledError.code,
        details: handledError.details,
        err: error instanceof Error ? error : undefined,
        rawError: error instanceof Error ? undefined : error,
        requestId: request.id,
      },
      handledError.message,
    )

    void reply.code(handledError.statusCode).send({
      requestId: request.id,
      error: {
        code: handledError.code,
        message: handledError.message,
        details: handledError.details,
      },
    })
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error
  }

  if (isRecord(error) && isRecord(error.error) && error.error.code === 'RATE_LIMITED') {
    return new AppError(429, 'RATE_LIMITED', 'Too many requests. Please retry after the rate limit window resets.')
  }

  const code = isRecord(error) && typeof error.code === 'string' ? error.code : undefined
  const statusCode = isRecord(error) && typeof error.statusCode === 'number' ? error.statusCode : undefined

  if (code === 'FST_ERR_CTP_BODY_TOO_LARGE' || statusCode === 413) {
    return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request payload is too large')
  }

  if (statusCode === 429) {
    return new AppError(429, 'RATE_LIMITED', 'Too many requests. Please retry after the rate limit window resets.')
  }

  return new AppError(500, 'INTERNAL_SERVER_ERROR', 'Internal server error')
}
