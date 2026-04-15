import { z } from 'zod'

import { ExecutionAttemptStatusSchema, ExecutionAuditEventSchema, ExecutionPreflightSchema } from './execution.js'
import { EntityIdSchema, AlgorandAddressSchema, IsoDatetimeSchema } from './primitives.js'
import { ProtocolActionIntentSchema } from './protocol.js'

export const ExecutionContractCallIntentSchema = z.object({
  appId: z.number().int().positive().optional(),
  args: z.object({
    name: z.string().trim().min(1).max(128),
  }),
  contractName: z.string().trim().min(1).max(80),
  method: z.string().trim().min(1).max(80),
  network: z.enum(['localnet', 'testnet', 'mainnet']).optional(),
  typedClient: z.string().trim().min(1).max(120),
})

export const PrepareExecutionRequestSchema = z
  .object({
    idempotencyKey: z.string().trim().min(1).max(120).optional(),
    walletAddress: AlgorandAddressSchema,
  })
  .strict()

export const SubmitExecutionResultRequestSchema = z
  .object({
    attemptId: EntityIdSchema,
    confirmationRound: z.number().int().nonnegative().optional(),
    idempotencyKey: z.string().trim().min(1).max(120),
    signedPayload: z.unknown().optional(),
    transactionIds: z.array(z.string().trim().min(1).max(120)).min(1).max(16),
  })
  .strict()

export const CancelExecutionSignatureRequestSchema = z
  .object({
    attemptId: EntityIdSchema,
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict()

export const PreparedExecutionSchema = z.object({
  auditTrail: z.array(ExecutionAuditEventSchema),
  contractCall: ExecutionContractCallIntentSchema,
  expiresAt: IsoDatetimeSchema,
  idempotencyKey: z.string().trim().min(1).max(120),
  preparedAt: IsoDatetimeSchema,
  preflight: ExecutionPreflightSchema,
  proposalId: EntityIdSchema,
  protocolIntent: ProtocolActionIntentSchema,
  status: z.literal('awaiting_user_signature'),
  attempt: z.object({
    id: EntityIdSchema,
    status: ExecutionAttemptStatusSchema,
  }),
})

export type CancelExecutionSignatureRequest = z.infer<typeof CancelExecutionSignatureRequestSchema>
export type ExecutionContractCallIntent = z.infer<typeof ExecutionContractCallIntentSchema>
export type PreparedExecution = z.infer<typeof PreparedExecutionSchema>
export type PrepareExecutionRequest = z.infer<typeof PrepareExecutionRequestSchema>
export type SubmitExecutionResultRequest = z.infer<typeof SubmitExecutionResultRequestSchema>
