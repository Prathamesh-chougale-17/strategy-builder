import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

import type { FastifyInstance, FastifyTypeProviderDefault, RawServerDefault } from 'fastify'
import type { AppLogger } from '@strategy-builder/logger'

type ApiFastifyInstance = FastifyInstance<
  RawServerDefault,
  IncomingMessage,
  ServerResponse<IncomingMessage>,
  AppLogger,
  FastifyTypeProviderDefault
>

export function setupRequestContext(app: ApiFastifyInstance): void {
  app.addHook('onRequest', (request, reply, next) => {
    reply.header('x-request-id', request.id)
    next()
  })

  app.addHook('onResponse', (request, reply, next) => {
    request.log.info(
      {
        method: request.method,
        path: request.routeOptions.url,
        requestId: request.id,
        statusCode: reply.statusCode,
      },
      'Request completed',
    )
    next()
  })
}

export function generateRequestId(headerValue: string | string[] | undefined): string {
  if (Array.isArray(headerValue)) {
    return headerValue[0] ?? randomUUID()
  }

  return headerValue ?? randomUUID()
}
