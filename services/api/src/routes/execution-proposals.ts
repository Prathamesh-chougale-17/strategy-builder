import type { FastifyPluginCallback } from 'fastify'
import type { ApiConfig } from '@strategy-builder/config'

import {
  parseCancelExecutionSignatureRequest,
  parseExecutionProposalIdParams,
  parseListExecutionProposalsQuery,
  parsePrepareExecutionRequest,
  parseSubmitExecutionResultRequest,
} from '../schemas/execution-proposal.js'
import { mutationRateLimitConfig } from '../plugins/security.js'
import type { ExecutionProposalService } from '../services/execution-proposal-service.js'

export interface ExecutionProposalRoutesOptions {
  config: ApiConfig
  service: ExecutionProposalService
}

export const executionProposalRoutes: FastifyPluginCallback<ExecutionProposalRoutesOptions> = (app, options, done) => {
  app.get('/execution-proposals', async (request) => {
    const query = parseListExecutionProposalsQuery(request.query)
    return options.service.list(query)
  })

  app.get('/execution-proposals/:id', async (request) => {
    const params = parseExecutionProposalIdParams(request.params)
    return options.service.getById(params.id)
  })

  app.post('/execution-proposals/:id/prepare', { config: mutationRateLimitConfig(options.config) }, async (request) => {
    const params = parseExecutionProposalIdParams(request.params)
    const body = parsePrepareExecutionRequest(request.body)
    return options.service.prepare(params.id, body)
  })

  app.post('/execution-proposals/:id/submit', { config: mutationRateLimitConfig(options.config) }, async (request) => {
    const params = parseExecutionProposalIdParams(request.params)
    const body = parseSubmitExecutionResultRequest(request.body)
    return options.service.submitResult(params.id, body)
  })

  app.post(
    '/execution-proposals/:id/cancel-signature',
    { config: mutationRateLimitConfig(options.config) },
    async (request) => {
      const params = parseExecutionProposalIdParams(request.params)
      const body = parseCancelExecutionSignatureRequest(request.body)
      return options.service.cancelSignature(params.id, body)
    },
  )

  done()
}
