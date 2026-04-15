import { z } from 'zod'

import {
  ActionQuoteSchema,
  type ActionQuote,
  type AssetStateSnapshot,
  type ProtocolActionIntent,
  type ProtocolFailureDescriptor,
  type ProtocolPreconditionResult,
} from '@strategy-builder/shared-domain'
import type { StrategyDsl } from '@strategy-builder/strategy-dsl'

import type {
  FetchMetricInputsResult,
  ParsePositionStateRequest,
  ProtocolAdapter,
} from '../interfaces.js'
import type { ProtocolAdapterEnvironmentConfig } from '../protocol-config.js'
import { createFailureDescriptor, createIntentSummary, createProtocolCheck, createProtocolState, extractStatusCode } from '../helpers.js'

const TinymanMarketSnapshotSchema = z.object({
  observedAt: z.string().datetime({ offset: true }),
  price: z.string().trim().min(1),
  volatility24h: z.string().trim().min(1).optional(),
  poolAvailable: z.boolean().default(true),
  payload: z.unknown().optional(),
})

const TinymanSwapQuoteSchema = z.object({
  quotedAt: z.string().datetime({ offset: true }),
  amountIn: z.string().trim().min(1),
  amountOut: z.string().trim().min(1),
  priceImpactBps: z.number().int().min(0).max(10_000).optional(),
  payload: z.unknown().optional(),
})

export type TinymanMarketSnapshot = z.infer<typeof TinymanMarketSnapshotSchema>
export type TinymanSwapQuote = z.infer<typeof TinymanSwapQuoteSchema>

export interface TinymanAdapterClient {
  getMarketSnapshot(request: {
    sourceAssetId: string
    strategyName: string
    targetAssetId?: string
  }): Promise<TinymanMarketSnapshot>
  getSwapQuote(request: {
    amount: string
    sourceAssetId: string
    targetAssetId: string
  }): Promise<TinymanSwapQuote>
}

export interface TinymanAdapterOptions {
  client: TinymanAdapterClient
  config: ProtocolAdapterEnvironmentConfig
}

function getTinymanTargetAssetId(strategy: StrategyDsl): string | undefined {
  const candidateBranches = [strategy.branches.ifTrue, strategy.branches.ifFalse]
  const action = candidateBranches.find((branchAction) => branchAction.protocolId === 'tinyman')
  return action?.targetAssetId
}

export function createTinymanAdapter(options: TinymanAdapterOptions): ProtocolAdapter {
  return {
    getProtocolId() {
      return 'tinyman'
    },
    getSupportedActions() {
      return ['swap']
    },
    async fetchMetricInputs(request): Promise<FetchMetricInputsResult> {
      const targetAssetId = getTinymanTargetAssetId(request.strategy)
      const snapshot = TinymanMarketSnapshotSchema.parse(
        await options.client.getMarketSnapshot(
          targetAssetId
            ? {
                sourceAssetId: request.strategy.sourceAssetId,
                strategyName: request.strategy.name,
                targetAssetId,
              }
            : {
                sourceAssetId: request.strategy.sourceAssetId,
                strategyName: request.strategy.name,
              },
        ),
      )
      const metrics =
        request.strategy.trigger.metricId === 'price'
          ? [
              {
                metricId: 'price' as const,
                value: snapshot.price,
                observedAt: snapshot.observedAt,
                source: 'tinyman',
              },
            ]
          : request.strategy.trigger.metricId === 'volatility_24h' && snapshot.volatility24h
            ? [
                {
                  metricId: 'volatility_24h' as const,
                  value: snapshot.volatility24h,
                  observedAt: snapshot.observedAt,
                  source: 'tinyman',
                },
              ]
            : []

      return {
        metrics,
        assets: [],
        protocols: [
          createProtocolState(
            'tinyman',
            snapshot.observedAt,
            snapshot.poolAvailable ? 'ready' : 'invalid',
            snapshot.poolAvailable ? undefined : 'Tinyman pool is unavailable for this asset pair',
          ),
        ],
      }
    },
    async quoteAction(request): Promise<ActionQuote | null> {
      if (request.action.type !== 'swap') {
        return null
      }

      const quote = TinymanSwapQuoteSchema.parse(
        await options.client.getSwapQuote({
          amount: request.amount,
          sourceAssetId: request.sourceAssetId,
          targetAssetId: request.action.targetAssetId,
        }),
      )

      return ActionQuoteSchema.parse({
        protocolId: 'tinyman',
        sourceAssetId: request.sourceAssetId,
        targetAssetId: request.action.targetAssetId,
        quotedAt: quote.quotedAt,
        amountIn: quote.amountIn,
        amountOut: quote.amountOut,
        ...(quote.priceImpactBps !== undefined ? { priceImpactBps: quote.priceImpactBps } : {}),
        ...(quote.payload !== undefined ? { payload: quote.payload } : {}),
      })
    },
    async validatePreconditions(request): Promise<ProtocolPreconditionResult> {
      try {
        const quote =
          request.action.type === 'swap' && !request.quote
            ? await this.quoteAction({
                action: request.action,
                amount: request.guardrails.minBalance,
                now: request.now,
                sourceAssetId: request.sourceAssetId,
                ...(request.walletAddress ? { walletAddress: request.walletAddress } : {}),
              })
            : request.quote ?? null

        const checks = [
          createProtocolCheck('protocol_state', 'pass', 'Tinyman market is available'),
          createProtocolCheck(
            'quote_freshness',
            quote ? 'pass' : 'fail',
            quote ? 'Tinyman quote is available' : 'Tinyman quote could not be loaded',
            quote?.priceImpactBps !== undefined
              ? {
                  actualValue: String(quote.priceImpactBps),
                  expectedValue: String(request.guardrails.maxSlippageBps),
                }
              : undefined,
          ),
        ]

        if (quote?.priceImpactBps !== undefined && quote.priceImpactBps > request.guardrails.maxSlippageBps) {
          checks[1] = createProtocolCheck(
            'quote_freshness',
            'fail',
            'Tinyman quote exceeds the configured slippage guardrail',
            {
              actualValue: String(quote.priceImpactBps),
              expectedValue: String(request.guardrails.maxSlippageBps),
            },
          )
        }

        return {
          protocolState: createProtocolState('tinyman', request.now, 'ready'),
          checks,
        }
      } catch (error) {
        return {
          protocolState: createProtocolState('tinyman', request.now, 'invalid', this.describeFailure(error).message),
          checks: [
            createProtocolCheck('protocol_state', 'fail', this.describeFailure(error).message),
            createProtocolCheck('quote_freshness', 'fail', 'Tinyman quote could not be validated'),
          ],
        }
      }
    },
    buildIntent(request): Promise<ProtocolActionIntent> {
      const targetAssetId = request.action.targetAssetId as 'algo' | 'usdc'

      return Promise.resolve(
        createIntentSummary(
        'tinyman',
        'swap',
        request.sourceAssetId,
        targetAssetId,
        request.createdAt,
        `Swap ${request.sourceAssetId} to ${request.action.targetAssetId} via Tinyman`,
        [
          {
            kind: 'asset_transfer',
            description: `Send ${request.sourceAssetId} into the Tinyman swap flow`,
            ...(options.config.assetIds[request.sourceAssetId] !== undefined
              ? { assetId: options.config.assetIds[request.sourceAssetId] }
              : {}),
            amount: request.quote?.amountIn ?? request.guardrails?.minBalance,
          },
          {
            kind: 'app_call',
            description: 'Invoke the Tinyman validator application',
            ...(options.config.appIds.validatorApp !== undefined ? { appId: options.config.appIds.validatorApp } : {}),
            note: 'Transaction signing and submission are handled outside the adapter',
          },
          {
            kind: 'asset_transfer',
            description: `Receive ${request.action.targetAssetId} from the Tinyman swap`,
            ...(options.config.assetIds[targetAssetId] !== undefined
              ? { assetId: options.config.assetIds[targetAssetId] }
              : {}),
            amount: request.quote?.amountOut,
          },
        ],
        {
          network: options.config.network,
          walletAddress: request.walletAddress,
        },
      ),
      )
    },
    parsePositionState(request: ParsePositionStateRequest): AssetStateSnapshot | undefined {
      const payload = request.rawPosition

      if (!payload || typeof payload !== 'object') {
        return undefined
      }

      const record = payload as Record<string, unknown>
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
      const statusCode = extractStatusCode(error)

      if (statusCode === 404) {
        return createFailureDescriptor('TINYMAN_POOL_NOT_FOUND', 'Tinyman pool was not found for the requested pair', false, error)
      }

      if (statusCode === 429 || (statusCode !== undefined && statusCode >= 500)) {
        return createFailureDescriptor('TINYMAN_TEMPORARY_FAILURE', 'Tinyman temporarily failed to respond', true, error)
      }

      return createFailureDescriptor(
        'TINYMAN_UNKNOWN_FAILURE',
        error instanceof Error ? error.message : 'Unknown Tinyman adapter failure',
        false,
        error,
      )
    },
  }
}
