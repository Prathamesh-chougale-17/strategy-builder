import {
  AssetStateSnapshotSchema,
  CanonicalDecimalStringSchema,
  ExecutionQuoteSchema,
  IsoDatetimeSchema,
  ProtocolStateSnapshotSchema,
  TriggerMetricIdSchema,
  type SupportedAssetId,
  type SupportedProtocolId,
  type TriggerMetricId,
} from '@strategy-builder/shared-domain'
import { z } from 'zod'

export const MetricObservationSchema = z.object({
  metricId: TriggerMetricIdSchema,
  value: CanonicalDecimalStringSchema,
  observedAt: IsoDatetimeSchema,
  source: z.string().trim().min(1).max(120),
})

export const QuoteInputSchema = ExecutionQuoteSchema.extend({
  payload: z.unknown(),
})

export const StrategyInputBundleSchema = z.object({
  loadedAt: IsoDatetimeSchema.optional(),
  metrics: z.array(MetricObservationSchema),
  assets: z.array(AssetStateSnapshotSchema),
  protocols: z.array(ProtocolStateSnapshotSchema),
  quotes: z.array(QuoteInputSchema),
})

export type MetricObservation = z.infer<typeof MetricObservationSchema>
export type StrategyInputBundle = z.infer<typeof StrategyInputBundleSchema>
export type AssetStateSnapshot = z.infer<typeof AssetStateSnapshotSchema>
export type ProtocolStateSnapshot = z.infer<typeof ProtocolStateSnapshotSchema>
export type QuoteInput = z.infer<typeof QuoteInputSchema>

export interface StrategyInputProvider {
  loadInputs(): Promise<StrategyInputBundle>
}

export interface StrategyInputLookup {
  getAsset(assetId: SupportedAssetId): AssetStateSnapshot | undefined
  getMetric(metricId: TriggerMetricId): MetricObservation | undefined
  getProtocol(protocolId: SupportedProtocolId): ProtocolStateSnapshot | undefined
  getQuote(input: {
    protocolId: SupportedProtocolId
    sourceAssetId: SupportedAssetId
    targetAssetId: SupportedAssetId
  }): QuoteInput | undefined
}

export function createStrategyInputLookup(bundle: StrategyInputBundle): StrategyInputLookup {
  const metricsById = new Map(bundle.metrics.map((metric) => [metric.metricId, metric]))
  const assetsById = new Map(bundle.assets.map((asset) => [asset.assetId, asset]))
  const protocolsById = new Map(bundle.protocols.map((protocol) => [protocol.protocolId, protocol]))
  const quotesByKey = new Map(
    bundle.quotes.map((quote) => [`${quote.protocolId}:${quote.sourceAssetId}:${quote.targetAssetId}`, quote]),
  )

  return {
    getAsset(assetId) {
      return assetsById.get(assetId)
    },
    getMetric(metricId) {
      return metricsById.get(metricId)
    },
    getProtocol(protocolId) {
      return protocolsById.get(protocolId)
    },
    getQuote(input) {
      return quotesByKey.get(`${input.protocolId}:${input.sourceAssetId}:${input.targetAssetId}`)
    },
  }
}
