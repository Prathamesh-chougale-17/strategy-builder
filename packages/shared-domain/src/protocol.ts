import { z } from 'zod'

import { CanonicalDecimalStringSchema, IsoDatetimeSchema } from './primitives.js'
import {
  ActionTypeSchema,
  GuardrailsSchema,
  SupportedAssetIdSchema,
  SupportedProtocolIdSchema,
  TriggerMetricIdSchema,
} from './strategy.js'
import {
  AssetStateSnapshotSchema,
  ExecutionQuoteSchema,
  GuardrailCheckSchema,
  ProtocolStateSnapshotSchema,
} from './execution.js'

export const MetricObservationSchema = z.object({
  metricId: TriggerMetricIdSchema,
  value: CanonicalDecimalStringSchema,
  observedAt: IsoDatetimeSchema,
  source: z.string().trim().min(1).max(120),
})

export const ActionQuoteSchema = ExecutionQuoteSchema.extend({
  amountIn: CanonicalDecimalStringSchema.optional(),
  amountOut: CanonicalDecimalStringSchema.optional(),
  priceImpactBps: z.number().int().min(0).max(10_000).optional(),
  payload: z.unknown().optional(),
})

export const StrategyInputBundleSchema = z.object({
  loadedAt: IsoDatetimeSchema.optional(),
  metrics: z.array(MetricObservationSchema),
  assets: z.array(AssetStateSnapshotSchema),
  protocols: z.array(ProtocolStateSnapshotSchema),
  quotes: z.array(ActionQuoteSchema),
})

export const ProtocolPreconditionResultSchema = z.object({
  protocolState: ProtocolStateSnapshotSchema,
  checks: z.array(GuardrailCheckSchema),
})

export const ProtocolActionIntentStepSchema = z.object({
  kind: z.enum(['payment', 'asset_transfer', 'app_call', 'protocol_operation']),
  description: z.string().trim().min(1).max(280),
  appId: z.number().int().nonnegative().optional(),
  assetId: z.number().int().nonnegative().optional(),
  amount: CanonicalDecimalStringSchema.optional(),
  note: z.string().trim().min(1).max(280).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const ProtocolActionIntentSchema = z.object({
  protocolId: SupportedProtocolIdSchema,
  actionType: ActionTypeSchema,
  sourceAssetId: SupportedAssetIdSchema,
  targetAssetId: SupportedAssetIdSchema,
  summary: z.string().trim().min(1).max(280),
  guardrails: GuardrailsSchema.optional(),
  steps: z.array(ProtocolActionIntentStepSchema).min(1),
  createdAt: IsoDatetimeSchema,
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const ProtocolFailureDescriptorSchema = z.object({
  code: z.string().trim().min(1).max(80),
  message: z.string().trim().min(1).max(280),
  retryable: z.boolean(),
  details: z.unknown().optional(),
})

export type MetricObservation = z.infer<typeof MetricObservationSchema>
export type ActionQuote = z.infer<typeof ActionQuoteSchema>
export type StrategyInputBundle = z.infer<typeof StrategyInputBundleSchema>
export type ProtocolPreconditionResult = z.infer<typeof ProtocolPreconditionResultSchema>
export type ProtocolActionIntent = z.infer<typeof ProtocolActionIntentSchema>
export type ProtocolActionIntentStep = z.infer<typeof ProtocolActionIntentStepSchema>
export type ProtocolFailureDescriptor = z.infer<typeof ProtocolFailureDescriptorSchema>
