import {
  ActionQuoteSchema,
  AssetStateSnapshotSchema,
  MetricObservationSchema,
  ProtocolStateSnapshotSchema,
  StrategyInputBundleSchema,
  type StrategyDefinition,
  type SupportedAssetId,
  type SupportedProtocolId,
  type TriggerMetricId,
  type ActionQuote,
  type AssetStateSnapshot,
  type MetricObservation,
  type ProtocolStateSnapshot,
  type StrategyInputBundle,
} from '@strategy-builder/shared-domain'

export const QuoteInputSchema = ActionQuoteSchema
export type QuoteInput = ActionQuote
export type { ActionQuote, AssetStateSnapshot, MetricObservation, ProtocolStateSnapshot, StrategyInputBundle }
export { AssetStateSnapshotSchema, MetricObservationSchema, ProtocolStateSnapshotSchema, StrategyInputBundleSchema }

export interface StrategyInputProvider {
  loadInputs(
    strategies: Array<{
      definition: StrategyDefinition
      walletAddress?: string
    }>,
  ): Promise<StrategyInputBundle>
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
