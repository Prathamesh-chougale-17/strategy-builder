import { ExecutionAttemptSchema, ExecutionProposalSchema, GuardrailsSchema, IsoDatetimeSchema, TriggerMetricIdSchema, TriggerOperatorSchema } from '@strategy-builder/shared-domain'
import { z } from 'zod'

import type { ExecutionProposalDetailRecord, ExecutionProposalSummaryRecord } from '../repositories/execution-proposal-repository.js'

export const QuoteSnapshotDtoSchema = z.object({
  id: z.string().trim().min(1).max(120),
  protocolId: z.string().trim().min(1).max(64),
  sourceAssetId: z.string().trim().min(1).max(32),
  targetAssetId: z.string().trim().min(1).max(32),
  quotedAt: IsoDatetimeSchema,
  payload: z.unknown(),
})

export const ExecutionProposalSummaryDtoSchema = ExecutionProposalSchema.extend({
  strategyVersionId: z.string().trim().min(1).max(120),
  attemptCount: z.number().int().nonnegative(),
})

export const ExecutionProposalDetailDtoSchema = ExecutionProposalSummaryDtoSchema.extend({
  attempts: z.array(ExecutionAttemptSchema),
  quoteSnapshot: QuoteSnapshotDtoSchema.optional(),
})

export type ExecutionProposalSummaryDto = z.infer<typeof ExecutionProposalSummaryDtoSchema>
export type ExecutionProposalDetailDto = z.infer<typeof ExecutionProposalDetailDtoSchema>

const TriggerSnapshotSchema = z.object({
  metricId: TriggerMetricIdSchema,
  operator: TriggerOperatorSchema,
  threshold: z.string().trim().min(1),
  observedValue: z.string().trim().min(1),
})

function mapExecutionProposalBase(record: ExecutionProposalSummaryRecord | ExecutionProposalDetailRecord) {
  return {
    id: record.id,
    strategyId: record.strategyId,
    strategyVersionId: record.strategyVersionId,
    strategyVersion: record.strategyVersion.dslVersion,
    strategyHash: record.strategyHash,
    branchTaken: record.branchTaken,
    status: record.status,
    proposedAt: record.proposedAt.toISOString(),
    expiresAt: record.expiresAt.toISOString(),
    reason: record.reason,
    idempotencyKey: record.idempotencyKey,
    triggerSnapshot: TriggerSnapshotSchema.parse(record.triggerSnapshot),
    action: ExecutionProposalSchema.shape.action.parse(record.actionJson),
    guardrails: GuardrailsSchema.parse(record.guardrailsJson),
  }
}

export function mapExecutionProposalSummary(record: ExecutionProposalSummaryRecord): ExecutionProposalSummaryDto {
  return ExecutionProposalSummaryDtoSchema.parse({
    ...mapExecutionProposalBase(record),
    attemptCount: record._count.attempts,
  })
}

export function mapExecutionProposalDetail(record: ExecutionProposalDetailRecord): ExecutionProposalDetailDto {
  return ExecutionProposalDetailDtoSchema.parse({
    ...mapExecutionProposalBase(record),
    attemptCount: record.attempts.length,
    attempts: record.attempts.map((attempt) =>
      ExecutionAttemptSchema.parse({
        id: attempt.id,
        proposalId: attempt.proposalId,
        status: attempt.status,
        requestedAt: attempt.requestedAt.toISOString(),
        submittedAt: attempt.submittedAt?.toISOString(),
        completedAt: attempt.completedAt?.toISOString(),
        transactionIds: attempt.transactionIds,
        errorCode: attempt.errorCode ?? undefined,
        errorMessage: attempt.errorMessage ?? undefined,
      }),
    ),
    quoteSnapshot: record.quoteSnapshot
      ? {
          id: record.quoteSnapshot.id,
          protocolId: record.quoteSnapshot.protocolId,
          sourceAssetId: record.quoteSnapshot.sourceAssetId,
          targetAssetId: record.quoteSnapshot.targetAssetId,
          quotedAt: record.quoteSnapshot.quotedAt.toISOString(),
          payload: record.quoteSnapshot.quotePayload,
        }
      : undefined,
  })
}
