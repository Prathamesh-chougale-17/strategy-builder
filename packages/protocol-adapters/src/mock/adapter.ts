import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import {
  StrategyInputBundleSchema,
  type ActionQuote,
  type AssetStateSnapshot,
  type ProtocolActionIntent,
  type ProtocolFailureDescriptor,
  type ProtocolPreconditionResult,
  type SupportedProtocolId,
  type StrategyInputBundle,
} from '@strategy-builder/shared-domain'

import type {
  FetchMetricInputsRequest,
  FetchMetricInputsResult,
  ParsePositionStateRequest,
  ProtocolAdapter,
  QuoteActionRequest,
} from '../interfaces.js'
import { createFailureDescriptor, createIntentSummary, createProtocolCheck, createProtocolState } from '../helpers.js'

export interface MockProtocolAdapterOptions {
  fixturePath: string
  protocolId: SupportedProtocolId
}

async function loadFixtureBundle(fixturePath: string): Promise<StrategyInputBundle> {
  const rawFixture = await readFile(resolve(process.cwd(), fixturePath), 'utf8')
  return StrategyInputBundleSchema.parse(JSON.parse(rawFixture) as unknown)
}

function rebaseFixtureTimestamps(bundle: StrategyInputBundle, timestamp: string): StrategyInputBundle {
  return {
    loadedAt: timestamp,
    metrics: bundle.metrics.map((metric) => ({
      ...metric,
      observedAt: timestamp,
    })),
    assets: bundle.assets.map((asset) => ({
      ...asset,
      observedAt: timestamp,
    })),
    protocols: bundle.protocols.map((protocol) => ({
      ...protocol,
      checkedAt: timestamp,
    })),
    quotes: bundle.quotes.map((quote) => ({
      ...quote,
      quotedAt: timestamp,
    })),
  }
}

function filterBundle(bundle: StrategyInputBundle, request: FetchMetricInputsRequest, protocolId: SupportedProtocolId): FetchMetricInputsResult {
  return {
    metrics: bundle.metrics.filter((metric) => metric.metricId === request.strategy.trigger.metricId),
    assets: bundle.assets.filter((asset) => asset.assetId === request.strategy.sourceAssetId),
    protocols: bundle.protocols.filter((protocol) => protocol.protocolId === protocolId),
  }
}

function findQuote(bundle: StrategyInputBundle, request: QuoteActionRequest): ActionQuote | null {
  if (request.action.type !== 'swap') {
    return null
  }

  return (
    bundle.quotes.find(
      (quote) =>
        quote.protocolId === request.action.protocolId &&
        quote.sourceAssetId === request.sourceAssetId &&
        quote.targetAssetId === request.action.targetAssetId,
    ) ?? null
  )
}

export function createMockProtocolAdapter(options: MockProtocolAdapterOptions): ProtocolAdapter {
  return {
    getProtocolId() {
      return options.protocolId
    },
    getSupportedActions() {
      return options.protocolId === 'tinyman' ? ['swap'] : ['lend', 'withdraw']
    },
    async fetchMetricInputs(request): Promise<FetchMetricInputsResult> {
      const bundle = rebaseFixtureTimestamps(await loadFixtureBundle(options.fixturePath), request.now)
      return filterBundle(bundle, request, options.protocolId)
    },
    async quoteAction(request): Promise<ActionQuote | null> {
      const bundle = rebaseFixtureTimestamps(await loadFixtureBundle(options.fixturePath), request.now)
      return findQuote(bundle, request)
    },
    async validatePreconditions(request): Promise<ProtocolPreconditionResult> {
      const bundle = rebaseFixtureTimestamps(await loadFixtureBundle(options.fixturePath), request.now)
      const protocolState =
        bundle.protocols.find((protocol) => protocol.protocolId === options.protocolId) ??
        createProtocolState(options.protocolId, request.now, 'invalid', 'Mock fixture did not define protocol state')
      const quote =
        request.action.type === 'swap'
          ? findQuote(bundle, {
              action: request.action,
              amount: request.guardrails.minBalance,
              now: request.now,
              sourceAssetId: request.sourceAssetId,
              ...(request.walletAddress ? { walletAddress: request.walletAddress } : {}),
            })
          : null

      return {
        protocolState,
        checks: [
          createProtocolCheck(
            'protocol_state',
            protocolState.status === 'ready' ? 'pass' : 'fail',
            protocolState.status === 'ready'
              ? 'Mock protocol is ready'
              : protocolState.detail ?? 'Mock protocol is unavailable',
          ),
          createProtocolCheck(
            'quote_freshness',
            request.action.type === 'swap' ? (quote ? 'pass' : 'fail') : 'not_applicable',
            request.action.type === 'swap'
              ? quote
                ? 'Mock quote is available'
                : 'Mock quote is missing'
              : 'Quote freshness is not required for this action type',
          ),
        ],
      }
    },
    buildIntent(request): Promise<ProtocolActionIntent> {
      const targetAssetId = request.action.targetAssetId as 'algo' | 'usdc'

      return Promise.resolve(
        createIntentSummary(
        options.protocolId,
        request.action.type,
        request.sourceAssetId,
        targetAssetId,
        request.createdAt,
        `Mock ${request.action.type} intent for ${request.sourceAssetId}`,
        [
          {
            kind: 'protocol_operation',
            description: `Mock ${request.action.type} operation routed through ${options.protocolId}`,
            amount: request.quote?.amountIn ?? request.guardrails?.minBalance,
            metadata: {
              walletAddress: request.walletAddress,
            },
          },
        ],
      ),
      )
    },
    parsePositionState(request: ParsePositionStateRequest): AssetStateSnapshot | undefined {
      const candidate = request.rawPosition

      if (!candidate || typeof candidate !== 'object') {
        return undefined
      }

      const record = candidate as Record<string, unknown>
      if (typeof record.availableBalance !== 'string' || typeof record.positionSize !== 'string') {
        return undefined
      }

      return {
        assetId: request.sourceAssetId,
        availableBalance: record.availableBalance,
        positionSize: record.positionSize,
        observedAt: request.observedAt,
      }
    },
    describeFailure(error): ProtocolFailureDescriptor {
      return createFailureDescriptor(
        'MOCK_ADAPTER_FAILURE',
        error instanceof Error ? error.message : 'Mock adapter failure',
        false,
        error,
      )
    },
  }
}
