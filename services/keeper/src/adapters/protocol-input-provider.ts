import type { AppLogger } from '@strategy-builder/logger'
import type {
  Action,
  ProtocolStateSnapshot,
  StrategyInputBundle,
  SupportedAssetId,
  SupportedProtocolId,
} from '@strategy-builder/shared-domain'
import type { StrategyDsl } from '@strategy-builder/strategy-dsl'
import type { ProtocolAdapterRegistry } from '@strategy-builder/protocol-adapters'

import type { StrategyInputProvider } from '../inputs/types.js'

export interface ProtocolInputProviderOptions {
  logger: AppLogger
  now?: () => string
  registry: ProtocolAdapterRegistry
}

function selectProtocols(strategy: StrategyDsl): SupportedProtocolId[] {
  return [...new Set([strategy.branches.ifTrue.protocolId, strategy.branches.ifFalse.protocolId])] as SupportedProtocolId[]
}

function selectQuoteableActions(strategy: StrategyDsl): Action[] {
  return [...new Map([strategy.branches.ifTrue, strategy.branches.ifFalse].map((action) => [`${action.protocolId}:${action.type}:${action.targetAssetId}`, action])).values()].filter(
    (action) => action.type === 'swap',
  )
}

function mergeByFreshness<TKey extends string, TValue>(
  map: Map<TKey, TValue>,
  key: TKey,
  candidate: TValue,
  getObservedAt: (value: TValue) => string,
): void {
  const existing = map.get(key)

  if (!existing) {
    map.set(key, candidate)
    return
  }

  if (Date.parse(getObservedAt(candidate)) >= Date.parse(getObservedAt(existing))) {
    map.set(key, candidate)
  }
}

function mergeProtocolState(map: Map<string, ProtocolStateSnapshot>, candidate: ProtocolStateSnapshot): void {
  const existing = map.get(candidate.protocolId)

  if (!existing) {
    map.set(candidate.protocolId, candidate)
    return
  }

  if (existing.status === 'invalid') {
    return
  }

  if (candidate.status === 'invalid' || Date.parse(candidate.checkedAt) >= Date.parse(existing.checkedAt)) {
    map.set(candidate.protocolId, candidate)
  }
}

export function createProtocolInputProvider(options: ProtocolInputProviderOptions): StrategyInputProvider {
  return {
    async loadInputs(strategies): Promise<StrategyInputBundle> {
      const loadedAt = options.now?.() ?? new Date().toISOString()
      const metrics = new Map<string, StrategyInputBundle['metrics'][number]>()
      const assets = new Map<string, StrategyInputBundle['assets'][number]>()
      const protocols = new Map<string, StrategyInputBundle['protocols'][number]>()
      const quotes = new Map<string, StrategyInputBundle['quotes'][number]>()

      for (const strategyRecord of strategies) {
        const sourceAssetId = strategyRecord.definition.sourceAssetId as SupportedAssetId
        const protocolIds = selectProtocols(strategyRecord.definition)

        for (const protocolId of protocolIds) {
          const adapter = options.registry.require(protocolId)

          try {
            const fetchedInputs = await adapter.fetchMetricInputs({
              now: loadedAt,
              strategy: strategyRecord.definition,
              ...(strategyRecord.walletAddress ? { walletAddress: strategyRecord.walletAddress } : {}),
            })

            for (const metric of fetchedInputs.metrics) {
              mergeByFreshness(metrics, metric.metricId, metric, (value) => value.observedAt)
            }

            for (const asset of fetchedInputs.assets) {
              mergeByFreshness(assets, asset.assetId, asset, (value) => value.observedAt)
            }

            for (const protocolState of fetchedInputs.protocols) {
              mergeProtocolState(protocols, protocolState)
            }
          } catch (error) {
            const failure = adapter.describeFailure(error)
            mergeProtocolState(protocols, {
              protocolId,
              checkedAt: loadedAt,
              status: 'invalid',
              detail: failure.message,
            })
            options.logger.warn(
              {
                errorCode: failure.code,
                errorMessage: failure.message,
                retryable: failure.retryable,
                strategyName: strategyRecord.definition.name,
                walletAddress: strategyRecord.walletAddress,
              },
              'Keeper failed to fetch protocol inputs',
            )
          }
        }

        for (const action of selectQuoteableActions(strategyRecord.definition)) {
          const adapter = options.registry.require(action.protocolId as SupportedProtocolId)

          try {
            const quote = await adapter.quoteAction({
              action,
              amount: strategyRecord.definition.guardrails.minBalance,
              now: loadedAt,
              sourceAssetId,
              ...(strategyRecord.walletAddress ? { walletAddress: strategyRecord.walletAddress } : {}),
            })

            if (!quote) {
              continue
            }

            mergeByFreshness(
              quotes,
              `${quote.protocolId}:${quote.sourceAssetId}:${quote.targetAssetId}`,
              quote,
              (value) => value.quotedAt,
            )
          } catch (error) {
            const failure = adapter.describeFailure(error)
            mergeProtocolState(protocols, {
              protocolId: action.protocolId,
              checkedAt: loadedAt,
              status: 'invalid',
              detail: failure.message,
            })
            options.logger.warn(
              {
                actionType: action.type,
                errorCode: failure.code,
                errorMessage: failure.message,
                retryable: failure.retryable,
                strategyName: strategyRecord.definition.name,
                targetAssetId: action.targetAssetId,
              },
              'Keeper failed to fetch protocol quote',
            )
          }
        }
      }

      const bundle: StrategyInputBundle = {
        loadedAt,
        metrics: [...metrics.values()],
        assets: [...assets.values()],
        protocols: [...protocols.values()],
        quotes: [...quotes.values()],
      }

      options.logger.debug(
        {
          assetSnapshots: bundle.assets.length,
          metrics: bundle.metrics.length,
          protocols: bundle.protocols.length,
          quotes: bundle.quotes.length,
          strategies: strategies.length,
        },
        'Loaded keeper inputs via protocol adapters',
      )

      return bundle
    },
  }
}
