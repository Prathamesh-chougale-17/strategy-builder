import type { FastifyPluginCallback } from 'fastify'

import type { DatabaseClient } from '../plugins/database.js'
import type { HealthResponse } from '../types/health.js'

export interface HealthRoutesOptions {
  database: DatabaseClient
  serviceName: string
}

export const healthRoutes: FastifyPluginCallback<HealthRoutesOptions> = (app, options, done) => {
  app.get('/health', async (_request, reply): Promise<HealthResponse> => {
    const database = await options.database.checkReadiness()
    const status = database.status === 'up' ? 'ready' : 'not_ready'

    void reply.code(status === 'ready' ? 200 : 503)

    return {
      service: options.serviceName,
      status,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      checks: {
        database,
      },
    }
  })

  done()
}
