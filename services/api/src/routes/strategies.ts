import type { FastifyPluginCallback } from 'fastify'
import type { ApiConfig } from '@strategy-builder/config'

import { parseCreateStrategyBody, parseListStrategiesQuery, parseStrategyIdParams, parseUpdateStrategyBody } from '../schemas/strategy.js'
import { mutationRateLimitConfig } from '../plugins/security.js'
import type { StrategyService } from '../services/strategy-service.js'

export interface StrategyRoutesOptions {
  config: ApiConfig
  service: StrategyService
}

export const strategyRoutes: FastifyPluginCallback<StrategyRoutesOptions> = (app, options, done) => {
  app.get('/strategies', async (request) => {
    const query = parseListStrategiesQuery(request.query)
    return options.service.list(query.status)
  })

  app.get('/strategies/:id', async (request) => {
    const params = parseStrategyIdParams(request.params)
    return options.service.getById(params.id)
  })

  app.post('/strategies', { config: mutationRateLimitConfig(options.config) }, async (request, reply) => {
    const body = parseCreateStrategyBody(request.body)
    const strategy = await options.service.create(body)

    void reply.code(201)
    return strategy
  })

  app.put('/strategies/:id', { config: mutationRateLimitConfig(options.config) }, async (request) => {
    const params = parseStrategyIdParams(request.params)
    const body = parseUpdateStrategyBody(request.body)

    return options.service.update(params.id, body)
  })

  app.post('/strategies/:id/pause', { config: mutationRateLimitConfig(options.config) }, async (request) => {
    const params = parseStrategyIdParams(request.params)
    return options.service.pause(params.id)
  })

  app.post('/strategies/:id/unpause', { config: mutationRateLimitConfig(options.config) }, async (request) => {
    const params = parseStrategyIdParams(request.params)
    return options.service.unpause(params.id)
  })

  done()
}
