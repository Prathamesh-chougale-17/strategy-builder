import type { ExecutionProposalStatus } from '@strategy-builder/shared-domain'

import type { Prisma } from '../../generated/prisma/client'
import type { ApiPrismaClient } from '../lib/prisma.js'

const executionProposalSummaryArgs = {
  include: {
    strategyVersion: true,
    _count: {
      select: {
        attempts: true,
      },
    },
  },
} as const satisfies Prisma.ExecutionProposalDefaultArgs

const executionProposalDetailArgs = {
  include: {
    strategyVersion: true,
    attempts: {
      orderBy: {
        requestedAt: 'desc',
      },
    },
    quoteSnapshot: true,
  },
} as const satisfies Prisma.ExecutionProposalDefaultArgs

export type ExecutionProposalSummaryRecord = Prisma.ExecutionProposalGetPayload<typeof executionProposalSummaryArgs>

export type ExecutionProposalDetailRecord = Prisma.ExecutionProposalGetPayload<typeof executionProposalDetailArgs>

export interface ExecutionProposalFilters {
  status?: ExecutionProposalStatus
  strategyId?: string
}

export function createExecutionProposalRepository(prisma: ApiPrismaClient) {
  return {
    async list(filters: ExecutionProposalFilters): Promise<ExecutionProposalSummaryRecord[]> {
      const where: Prisma.ExecutionProposalWhereInput = {}

      if (filters.status) {
        where.status = filters.status
      }

      if (filters.strategyId) {
        where.strategyId = filters.strategyId
      }

      return prisma.executionProposal.findMany({
        where,
        ...executionProposalSummaryArgs,
        orderBy: {
          proposedAt: 'desc',
        },
      })
    },

    async findById(id: string): Promise<ExecutionProposalDetailRecord | null> {
      return prisma.executionProposal.findUnique({
        where: { id },
        ...executionProposalDetailArgs,
      })
    },
  }
}

export type ExecutionProposalRepository = ReturnType<typeof createExecutionProposalRepository>
