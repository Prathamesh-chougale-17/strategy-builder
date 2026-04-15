import type { FastifyPluginCallback } from 'fastify'

import { parseExecutionProposalIdParams, parseListExecutionProposalsQuery } from '../schemas/execution-proposal.js'
import type { ExecutionProposalService } from '../services/execution-proposal-service.js'

export interface ExecutionProposalRoutesOptions {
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

  done()
}
