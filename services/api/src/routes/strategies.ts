import type { FastifyPluginCallback } from 'fastify'

import { parseCreateStrategyBody, parseListStrategiesQuery, parseStrategyIdParams, parseUpdateStrategyBody } from '../schemas/strategy.js'
import type { StrategyService } from '../services/strategy-service.js'

export interface StrategyRoutesOptions {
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

  app.post('/strategies', async (request, reply) => {
    const body = parseCreateStrategyBody(request.body)
    const strategy = await options.service.create(body)

    void reply.code(201)
    return strategy
  })

  app.put('/strategies/:id', async (request) => {
    const params = parseStrategyIdParams(request.params)
    const body = parseUpdateStrategyBody(request.body)

    return options.service.update(params.id, body)
  })

  app.post('/strategies/:id/pause', async (request) => {
    const params = parseStrategyIdParams(request.params)
    return options.service.pause(params.id)
  })

  app.post('/strategies/:id/unpause', async (request) => {
    const params = parseStrategyIdParams(request.params)
    return options.service.unpause(params.id)
  })

  done()
}
