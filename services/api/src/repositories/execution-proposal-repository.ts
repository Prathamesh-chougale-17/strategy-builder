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
    strategy: {
      include: {
        owner: true,
      },
    },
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

export type ExecutionAttemptRecord = Prisma.ExecutionAttemptGetPayload<Record<string, never>>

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

    async findAttemptByIdempotencyKey(idempotencyKey: string): Promise<ExecutionAttemptRecord | null> {
      return prisma.executionAttempt.findUnique({
        where: { idempotencyKey },
      })
    },

    async createPreparedAttempt(input: {
      attemptId: string
      auditTrail: Prisma.InputJsonValue
      executionIntent: Prisma.InputJsonValue
      idempotencyKey: string
      preparedAt: Date
      proposalId: string
    }): Promise<ExecutionAttemptRecord> {
      return prisma.$transaction(async (transaction) => {
        const attempt = await transaction.executionAttempt.create({
          data: {
            id: input.attemptId,
            proposalId: input.proposalId,
            status: 'awaiting_user_signature',
            idempotencyKey: input.idempotencyKey,
            preparedAt: input.preparedAt,
            executionIntentJson: input.executionIntent,
            auditTrailJson: input.auditTrail,
          },
        })

        await transaction.executionProposal.update({
          where: { id: input.proposalId },
          data: {
            status: 'awaiting_user_signature',
          },
        })

        return attempt
      })
    },

    async markAttemptSubmitted(input: {
      attemptId: string
      auditTrail: Prisma.InputJsonValue
      completedAt?: Date
      confirmationRound?: number
      proposalId: string
      signedPayload?: Prisma.InputJsonValue
      status: 'submitted' | 'confirmed'
      submittedAt: Date
      transactionIds: string[]
    }): Promise<ExecutionAttemptRecord> {
      return prisma.$transaction(async (transaction) => {
        const attempt = await transaction.executionAttempt.update({
          where: { id: input.attemptId },
          data: {
            status: input.status,
            submittedAt: input.submittedAt,
            ...(input.completedAt ? { completedAt: input.completedAt } : {}),
            ...(input.confirmationRound !== undefined ? { confirmationRound: input.confirmationRound } : {}),
            transactionIds: input.transactionIds,
            ...(input.signedPayload ? { signedPayloadJson: input.signedPayload } : {}),
            auditTrailJson: input.auditTrail,
          },
        })

        await transaction.executionProposal.update({
          where: { id: input.proposalId },
          data: {
            status: input.status,
          },
        })

        return attempt
      })
    },

    async markAttemptCancelled(input: {
      attemptId: string
      auditTrail: Prisma.InputJsonValue
      completedAt: Date
      errorCode: string
      errorMessage: string
      proposalId: string
    }): Promise<ExecutionAttemptRecord> {
      return prisma.$transaction(async (transaction) => {
        const attempt = await transaction.executionAttempt.update({
          where: { id: input.attemptId },
          data: {
            status: 'cancelled',
            completedAt: input.completedAt,
            errorCode: input.errorCode,
            errorMessage: input.errorMessage,
            auditTrailJson: input.auditTrail,
          },
        })

        await transaction.executionProposal.update({
          where: { id: input.proposalId },
          data: {
            status: 'cancelled',
          },
        })

        return attempt
      })
    },
  }
}

export type ExecutionProposalRepository = ReturnType<typeof createExecutionProposalRepository>
