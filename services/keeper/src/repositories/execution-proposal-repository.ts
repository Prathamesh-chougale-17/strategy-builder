import { Prisma } from '../../../api/generated/prisma/client'
import type { KeeperPrismaClient } from '../lib/prisma.js'
import type { ProposalDraft } from '../evaluator/types.js'

export type PersistExecutionProposalResult =
  | { id: string; kind: 'created' }
  | { id: string; kind: 'duplicate' }

export interface PersistExecutionProposalInput extends ProposalDraft {
  idempotencyKey: string
}

export interface KeeperExecutionProposalRepository {
  createPendingProposal(input: PersistExecutionProposalInput): Promise<PersistExecutionProposalResult>
}

export function createKeeperExecutionProposalRepository(prisma: KeeperPrismaClient): KeeperExecutionProposalRepository {
  return {
    async createPendingProposal(input): Promise<PersistExecutionProposalResult> {
      try {
        const created = await prisma.executionProposal.create({
          data: {
            strategyId: input.strategyId,
            strategyVersionId: input.strategyVersionId,
            strategyHash: input.strategyHash,
            branchTaken: input.branchTaken,
            status: input.status,
            proposedAt: new Date(input.proposedAt),
            expiresAt: new Date(input.expiresAt),
            reason: input.reason,
            idempotencyKey: input.idempotencyKey,
            triggerSnapshot: input.triggerSnapshot as Prisma.InputJsonValue,
            actionJson: input.intendedActions as Prisma.InputJsonValue,
            guardrailsJson: input.guardrails as Prisma.InputJsonValue,
            preflightJson: input.preflight as Prisma.InputJsonValue,
            ...(input.quoteSnapshot
              ? {
                  quoteSnapshot: {
                    create: {
                      protocolId: input.quoteSnapshot.protocolId,
                      sourceAssetId: input.quoteSnapshot.sourceAssetId,
                      targetAssetId: input.quoteSnapshot.targetAssetId,
                      quotedAt: new Date(input.quoteSnapshot.quotedAt),
                      quotePayload: input.quoteSnapshot.payload as Prisma.InputJsonValue,
                    },
                  },
                }
              : {}),
          },
          select: {
            id: true,
          },
        })

        return {
          kind: 'created',
          id: created.id,
        }
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const existing = await prisma.executionProposal.findUnique({
            where: {
              idempotencyKey: input.idempotencyKey,
            },
            select: {
              id: true,
            },
          })

          if (existing) {
            return {
              kind: 'duplicate',
              id: existing.id,
            }
          }
        }

        throw error
      }
    },
  }
}
