import { z } from 'zod'

import { executionAttemptStatusValues, executionProposalStatusValues } from './catalog.js'
import { CanonicalDecimalStringSchema, EntityIdSchema, IsoDatetimeSchema } from './primitives.js'
import {
  ActionSchema,
  GuardrailsSchema,
  SupportedAssetIdSchema,
  SupportedProtocolIdSchema,
  TriggerMetricIdSchema,
  TriggerOperatorSchema,
} from './strategy.js'

export const ExecutionProposalStatusSchema = z.enum(executionProposalStatusValues)
export const ExecutionAttemptStatusSchema = z.enum(executionAttemptStatusValues)
export const ExecutionAuditActorSchema = z.enum(['keeper', 'api', 'wallet_user', 'system'])
export const BranchTakenSchema = z.enum(['ifTrue', 'ifFalse'])
export const GuardrailCheckStatusSchema = z.enum(['pass', 'fail', 'not_applicable'])
export const GuardrailCheckCodeSchema = z.enum([
  'metric_freshness',
  'cooldown',
  'min_balance',
  'max_position_size',
  'protocol_state',
  'quote_freshness',
])
export const ProtocolStateStatusSchema = z.enum(['ready', 'invalid'])

export const TriggerSnapshotSchema = z.object({
  metricId: TriggerMetricIdSchema,
  operator: TriggerOperatorSchema,
  threshold: CanonicalDecimalStringSchema,
  observedValue: CanonicalDecimalStringSchema,
  observedAt: IsoDatetimeSchema,
})

export const AssetStateSnapshotSchema = z.object({
  assetId: SupportedAssetIdSchema,
  availableBalance: CanonicalDecimalStringSchema,
  positionSize: CanonicalDecimalStringSchema,
  observedAt: IsoDatetimeSchema,
})

export const ProtocolStateSnapshotSchema = z.object({
  protocolId: SupportedProtocolIdSchema,
  status: ProtocolStateStatusSchema,
  checkedAt: IsoDatetimeSchema,
  detail: z.string().trim().min(1).max(280).optional(),
})

export const ExecutionQuoteSchema = z.object({
  protocolId: SupportedProtocolIdSchema,
  sourceAssetId: SupportedAssetIdSchema,
  targetAssetId: SupportedAssetIdSchema,
  quotedAt: IsoDatetimeSchema,
})

export const GuardrailCheckSchema = z.object({
  code: GuardrailCheckCodeSchema,
  status: GuardrailCheckStatusSchema,
  message: z.string().trim().min(1).max(500),
  actualValue: z.string().trim().min(1).max(120).optional(),
  expectedValue: z.string().trim().min(1).max(120).optional(),
})

export const ExecutionPreflightSchema = z.object({
  evaluatedAt: IsoDatetimeSchema,
  assetSnapshot: AssetStateSnapshotSchema.optional(),
  protocolState: ProtocolStateSnapshotSchema.optional(),
  quote: ExecutionQuoteSchema.optional(),
  checks: z.array(GuardrailCheckSchema).min(1),
})

export const ExecutionAuditEventSchema = z.object({
  actor: ExecutionAuditActorSchema,
  message: z.string().trim().min(1).max(500),
  metadata: z.record(z.string(), z.unknown()).optional(),
  occurredAt: IsoDatetimeSchema,
  status: ExecutionProposalStatusSchema,
})

export const ExecutionProposalSchema = z.object({
  id: EntityIdSchema,
  strategyId: EntityIdSchema,
  strategyVersion: z.literal('1.0.0'),
  strategyHash: z.string().trim().min(1).max(128),
  branchTaken: BranchTakenSchema,
  status: ExecutionProposalStatusSchema,
  proposedAt: IsoDatetimeSchema,
  expiresAt: IsoDatetimeSchema,
  reason: z.string().trim().min(1).max(500),
  idempotencyKey: z.string().trim().min(1).max(120),
  triggerSnapshot: TriggerSnapshotSchema,
  intendedActions: z.array(ActionSchema).min(1).max(1),
  guardrails: GuardrailsSchema,
  preflight: ExecutionPreflightSchema,
})

export const ExecutionAttemptSchema = z.object({
  id: EntityIdSchema,
  proposalId: EntityIdSchema,
  status: ExecutionAttemptStatusSchema,
  requestedAt: IsoDatetimeSchema,
  preparedAt: IsoDatetimeSchema.optional(),
  submittedAt: IsoDatetimeSchema.optional(),
  completedAt: IsoDatetimeSchema.optional(),
  confirmationRound: z.number().int().nonnegative().optional(),
  idempotencyKey: z.string().trim().min(1).max(120).optional(),
  transactionIds: z.array(z.string().trim().min(1)).max(16),
  auditTrail: z.array(ExecutionAuditEventSchema).optional(),
  errorCode: z.string().trim().min(1).max(80).optional(),
  errorMessage: z.string().trim().min(1).max(500).optional(),
})

export type ExecutionProposal = z.infer<typeof ExecutionProposalSchema>
export type ExecutionAttempt = z.infer<typeof ExecutionAttemptSchema>
export type ExecutionAuditActor = z.infer<typeof ExecutionAuditActorSchema>
export type ExecutionAuditEvent = z.infer<typeof ExecutionAuditEventSchema>
export type BranchTaken = z.infer<typeof BranchTakenSchema>
export type GuardrailCheck = z.infer<typeof GuardrailCheckSchema>
export type ExecutionPreflight = z.infer<typeof ExecutionPreflightSchema>
export type TriggerSnapshot = z.infer<typeof TriggerSnapshotSchema>
export type AssetStateSnapshot = z.infer<typeof AssetStateSnapshotSchema>
export type ProtocolStateSnapshot = z.infer<typeof ProtocolStateSnapshotSchema>
export type ExecutionQuote = z.infer<typeof ExecutionQuoteSchema>
