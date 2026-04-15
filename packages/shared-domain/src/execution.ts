import { z } from 'zod'

import { executionAttemptStatusValues, executionProposalStatusValues } from './catalog.js'
import { EntityIdSchema, IsoDatetimeSchema } from './primitives.js'
import { ActionSchema, GuardrailsSchema, TriggerMetricIdSchema, TriggerOperatorSchema } from './strategy.js'

export const ExecutionProposalStatusSchema = z.enum(executionProposalStatusValues)
export const ExecutionAttemptStatusSchema = z.enum(executionAttemptStatusValues)
export const BranchTakenSchema = z.enum(['ifTrue', 'ifFalse'])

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
  triggerSnapshot: z.object({
    metricId: TriggerMetricIdSchema,
    operator: TriggerOperatorSchema,
    threshold: z.string().trim().min(1),
    observedValue: z.string().trim().min(1),
  }),
  action: ActionSchema,
  guardrails: GuardrailsSchema,
})

export const ExecutionAttemptSchema = z.object({
  id: EntityIdSchema,
  proposalId: EntityIdSchema,
  status: ExecutionAttemptStatusSchema,
  requestedAt: IsoDatetimeSchema,
  submittedAt: IsoDatetimeSchema.optional(),
  completedAt: IsoDatetimeSchema.optional(),
  transactionIds: z.array(z.string().trim().min(1)).max(16),
  errorCode: z.string().trim().min(1).max(80).optional(),
  errorMessage: z.string().trim().min(1).max(500).optional(),
})

export type ExecutionProposal = z.infer<typeof ExecutionProposalSchema>
export type ExecutionAttempt = z.infer<typeof ExecutionAttemptSchema>
