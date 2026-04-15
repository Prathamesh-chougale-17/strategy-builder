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
    const handledError =
      error instanceof AppError ? error : new AppError(500, 'INTERNAL_SERVER_ERROR', 'Internal server error')
    const logLevel = handledError.statusCode >= 500 ? 'error' : 'warn'

    request.log[logLevel](
      {
        code: handledError.code,
        details: handledError.details,
        err: error,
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
