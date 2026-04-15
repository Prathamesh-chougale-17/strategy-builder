import { NotFoundError } from '../errors/app-error.js'
import { mapExecutionProposalDetail, mapExecutionProposalSummary, type ExecutionProposalDetailDto, type ExecutionProposalSummaryDto } from '../dto/execution-proposal.js'
import type { ExecutionProposalRepository } from '../repositories/execution-proposal-repository.js'
import type { ListExecutionProposalsQuery } from '../schemas/execution-proposal.js'

export interface ExecutionProposalService {
  getById(id: string): Promise<ExecutionProposalDetailDto>
  list(filters: ListExecutionProposalsQuery): Promise<ExecutionProposalSummaryDto[]>
}

export function createExecutionProposalService(repository: ExecutionProposalRepository): ExecutionProposalService {
  return {
    async getById(id) {
      const proposal = await repository.findById(id)

      if (!proposal) {
        throw new NotFoundError(`Execution proposal ${id} was not found`)
      }

      return mapExecutionProposalDetail(proposal)
    },

    async list(filters) {
      const proposals = await repository.list({
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.strategyId ? { strategyId: filters.strategyId } : {}),
      })
      return proposals.map(mapExecutionProposalSummary)
    },
  }
}
