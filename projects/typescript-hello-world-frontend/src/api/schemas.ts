import {
  ExecutionAttemptSchema,
  ExecutionPreflightSchema,
  ExecutionProposalSchema,
  ExecutionQuoteSchema,
  PreparedExecutionSchema,
  PrepareExecutionRequestSchema,
  SubmitExecutionResultRequestSchema,
  CancelExecutionSignatureRequestSchema as SharedCancelExecutionSignatureRequestSchema,
  GuardrailsSchema,
  IsoDatetimeSchema,
  StrategyDefinitionSchema,
  StrategyStatusSchema,
  WalletOwnerSchema,
  AlgorandAddressSchema,
} from '@strategy-builder/shared-domain'
import { z } from 'zod'

export const ApiErrorDetailSchema = z.object({
  path: z.string().trim().min(1),
  code: z.string().trim().min(1),
  message: z.string().trim().min(1),
})

export const ApiErrorSchema = z.object({
  statusCode: z.number().int().nonnegative(),
  code: z.string().trim().min(1),
  message: z.string().trim().min(1),
  details: z.array(ApiErrorDetailSchema).optional(),
})

export const StrategyOwnerDtoSchema = WalletOwnerSchema.pick({
  id: true,
  walletAddress: true,
  displayName: true,
  createdAt: true,
})

export const StrategyVersionSummaryDtoSchema = z.object({
  id: z.string().trim().min(1).max(120),
  versionNumber: z.number().int().positive(),
  dslVersion: z.string().trim().min(1).max(16),
  strategyHash: z.string().trim().min(1).max(128),
  createdAt: IsoDatetimeSchema,
})

export const StrategySummaryDtoSchema = z.object({
  id: z.string().trim().min(1).max(120),
  ownerId: z.string().trim().min(1).max(120),
  owner: StrategyOwnerDtoSchema,
  status: StrategyStatusSchema,
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().max(280).optional(),
  sourceAssetId: z.string().trim().min(1).max(32),
  currentVersionId: z.string().trim().min(1).max(120),
  currentVersionNumber: z.number().int().positive(),
  currentDslVersion: z.string().trim().min(1).max(16),
  strategyHash: z.string().trim().min(1).max(128),
  createdAt: IsoDatetimeSchema,
  updatedAt: IsoDatetimeSchema,
  pausedAt: IsoDatetimeSchema.optional(),
})

export const StrategyDetailDtoSchema = StrategySummaryDtoSchema.extend({
  definition: StrategyDefinitionSchema,
  versions: z.array(StrategyVersionSummaryDtoSchema).min(1),
})

export const CreateStrategyRequestSchema = z.object({
  walletAddress: AlgorandAddressSchema,
  definition: StrategyDefinitionSchema,
  status: StrategyStatusSchema.optional(),
})

export const UpdateStrategyRequestSchema = z.object({
  walletAddress: AlgorandAddressSchema.optional(),
  definition: StrategyDefinitionSchema,
})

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

export const ExecutionProposalListQuerySchema = z.object({
  status: ExecutionProposalSchema.shape.status.optional(),
  strategyId: z.string().trim().min(1).max(120).optional(),
})

export const ExecutionProposalPreflightSchema = ExecutionPreflightSchema
export const PreparedExecutionDtoSchema = PreparedExecutionSchema
export const PrepareExecutionProposalRequestSchema = PrepareExecutionRequestSchema
export const SubmitExecutionProposalRequestSchema = SubmitExecutionResultRequestSchema
export const CancelExecutionSignatureRequestSchema = SharedCancelExecutionSignatureRequestSchema

export type ApiErrorDetail = z.infer<typeof ApiErrorDetailSchema>
export type ApiErrorResponse = z.infer<typeof ApiErrorSchema>
export type StrategySummaryDto = z.infer<typeof StrategySummaryDtoSchema>
export type StrategyDetailDto = z.infer<typeof StrategyDetailDtoSchema>
export type CreateStrategyRequest = z.infer<typeof CreateStrategyRequestSchema>
export type UpdateStrategyRequest = z.infer<typeof UpdateStrategyRequestSchema>
export type ExecutionProposalSummaryDto = z.infer<typeof ExecutionProposalSummaryDtoSchema>
export type ExecutionProposalDetailDto = z.infer<typeof ExecutionProposalDetailDtoSchema>
export type ExecutionProposalListQuery = z.infer<typeof ExecutionProposalListQuerySchema>
export type PreparedExecutionDto = z.infer<typeof PreparedExecutionDtoSchema>
export type PrepareExecutionProposalRequest = z.infer<typeof PrepareExecutionProposalRequestSchema>
export type SubmitExecutionProposalRequest = z.infer<typeof SubmitExecutionProposalRequestSchema>
export type CancelExecutionSignatureRequest = z.infer<typeof CancelExecutionSignatureRequestSchema>
export type QuoteSnapshotDto = z.infer<typeof QuoteSnapshotDtoSchema>
export type ExecutionProposalPreflight = z.infer<typeof ExecutionProposalPreflightSchema>
export type StrategyVersionSummaryDto = z.infer<typeof StrategyVersionSummaryDtoSchema>
export type StrategyOwnerDto = z.infer<typeof StrategyOwnerDtoSchema>
export type StrategyGuardrailsDto = z.infer<typeof GuardrailsSchema>
