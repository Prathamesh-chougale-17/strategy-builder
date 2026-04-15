import {
  ExecutionAttemptSchema,
  ExecutionAuditEventSchema,
  ExecutionPreflightSchema,
  ExecutionProposalSchema,
  ExecutionQuoteSchema,
  GuardrailsSchema,
  TriggerSnapshotSchema,
} from '@strategy-builder/shared-domain'
import { z } from 'zod'

import type { ExecutionProposalDetailRecord, ExecutionProposalSummaryRecord } from '../repositories/execution-proposal-repository.js'

export const QuoteSnapshotDtoSchema = ExecutionQuoteSchema.extend({
  id: z.string().trim().min(1).max(120),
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

export function mapExecutionAttemptDto(attempt: ExecutionProposalDetailRecord['attempts'][number]) {
  return ExecutionAttemptSchema.parse({
    id: attempt.id,
    proposalId: attempt.proposalId,
    status: attempt.status,
    requestedAt: attempt.requestedAt.toISOString(),
    preparedAt: attempt.preparedAt?.toISOString(),
    submittedAt: attempt.submittedAt?.toISOString(),
    completedAt: attempt.completedAt?.toISOString(),
    confirmationRound: attempt.confirmationRound ?? undefined,
    idempotencyKey: attempt.idempotencyKey ?? undefined,
    transactionIds: attempt.transactionIds,
    auditTrail: attempt.auditTrailJson
      ? z.array(ExecutionAuditEventSchema).parse(attempt.auditTrailJson)
      : undefined,
    errorCode: attempt.errorCode ?? undefined,
    errorMessage: attempt.errorMessage ?? undefined,
  })
}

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
    intendedActions: z.array(ExecutionProposalSchema.shape.intendedActions.element).parse(record.actionJson),
    guardrails: GuardrailsSchema.parse(record.guardrailsJson),
    preflight: ExecutionPreflightSchema.parse(record.preflightJson),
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
    attempts: record.attempts.map(mapExecutionAttemptDto),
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
