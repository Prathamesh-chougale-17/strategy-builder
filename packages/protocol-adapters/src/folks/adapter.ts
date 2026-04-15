import { z } from 'zod'

import {
  ActionQuoteSchema,
  type ActionQuote,
  type AssetStateSnapshot,
  type ProtocolActionIntent,
  type ProtocolFailureDescriptor,
  type ProtocolPreconditionResult,
} from '@strategy-builder/shared-domain'

import type {
  FetchMetricInputsResult,
  ParsePositionStateRequest,
  ProtocolAdapter,
} from '../interfaces.js'
import type { ProtocolAdapterEnvironmentConfig } from '../protocol-config.js'
import { createFailureDescriptor, createIntentSummary, createProtocolCheck, createProtocolState, extractStatusCode } from '../helpers.js'

const FolksMarketSnapshotSchema = z.object({
  observedAt: z.string().datetime({ offset: true }),
  supplyApy: z.string().trim().min(1),
  marketActive: z.boolean().default(true),
  payload: z.unknown().optional(),
})

const FolksActionQuoteSchema = z.object({
  quotedAt: z.string().datetime({ offset: true }),
  amountIn: z.string().trim().min(1),
  amountOut: z.string().trim().min(1),
  payload: z.unknown().optional(),
})

export type FolksMarketSnapshot = z.infer<typeof FolksMarketSnapshotSchema>
export type FolksActionQuote = z.infer<typeof FolksActionQuoteSchema>

export interface FolksAdapterClient {
  getMarketSnapshot(request: {
    assetId: string
    strategyName: string
  }): Promise<FolksMarketSnapshot>
  getActionQuote(request: {
    actionType: 'lend' | 'withdraw'
    amount: string
    assetId: string
  }): Promise<FolksActionQuote>
}

export interface FolksAdapterOptions {
  client: FolksAdapterClient
  config: ProtocolAdapterEnvironmentConfig
}

export function createFolksAdapter(options: FolksAdapterOptions): ProtocolAdapter {
  return {
    getProtocolId() {
      return 'folks-finance'
    },
    getSupportedActions() {
      return ['lend', 'withdraw']
    },
    async fetchMetricInputs(request): Promise<FetchMetricInputsResult> {
      const snapshot = FolksMarketSnapshotSchema.parse(
        await options.client.getMarketSnapshot({
          assetId: request.strategy.sourceAssetId,
          strategyName: request.strategy.name,
        }),
      )
      const metrics =
        request.strategy.trigger.metricId === 'supply_apy'
          ? [
              {
                metricId: 'supply_apy' as const,
                value: snapshot.supplyApy,
                observedAt: snapshot.observedAt,
                source: 'folks-finance',
              },
            ]
          : []

      return {
        metrics,
        assets: [],
        protocols: [
          createProtocolState(
            'folks-finance',
            snapshot.observedAt,
            snapshot.marketActive ? 'ready' : 'invalid',
            snapshot.marketActive ? undefined : 'Folks market is not active for the requested asset',
          ),
        ],
      }
    },
    async quoteAction(request): Promise<ActionQuote | null> {
      if (request.action.type !== 'lend' && request.action.type !== 'withdraw') {
        return null
      }

      const quote = FolksActionQuoteSchema.parse(
        await options.client.getActionQuote({
          actionType: request.action.type,
          amount: request.amount,
          assetId: request.sourceAssetId,
        }),
      )

      return ActionQuoteSchema.parse({
        protocolId: 'folks-finance',
        sourceAssetId: request.sourceAssetId,
        targetAssetId: request.action.targetAssetId,
        quotedAt: quote.quotedAt,
        amountIn: quote.amountIn,
        amountOut: quote.amountOut,
        ...(quote.payload !== undefined ? { payload: quote.payload } : {}),
      })
    },
    async validatePreconditions(request): Promise<ProtocolPreconditionResult> {
      try {
        const snapshot = FolksMarketSnapshotSchema.parse(
          await options.client.getMarketSnapshot({
            assetId: request.sourceAssetId,
            strategyName: request.action.type,
          }),
        )
        return {
          protocolState: createProtocolState(
            'folks-finance',
            snapshot.observedAt,
            snapshot.marketActive ? 'ready' : 'invalid',
            snapshot.marketActive ? undefined : 'Folks market is not active',
          ),
          checks: [
            createProtocolCheck(
              'protocol_state',
              snapshot.marketActive ? 'pass' : 'fail',
              snapshot.marketActive ? 'Folks market is active' : 'Folks market is not active',
            ),
            createProtocolCheck('quote_freshness', 'not_applicable', 'Quote freshness is not required for lending actions'),
          ],
        }
      } catch (error) {
        return {
          protocolState: createProtocolState('folks-finance', request.now, 'invalid', this.describeFailure(error).message),
          checks: [
            createProtocolCheck('protocol_state', 'fail', this.describeFailure(error).message),
            createProtocolCheck('quote_freshness', 'not_applicable', 'Quote freshness is not required for lending actions'),
          ],
        }
      }
    },
    buildIntent(request): Promise<ProtocolActionIntent> {
      const targetAssetId = request.action.targetAssetId as 'algo' | 'usdc'
      const lendingPoolAppId =
        request.sourceAssetId === 'algo' ? options.config.appIds.algoPoolApp : options.config.appIds.usdcPoolApp

      return Promise.resolve(
        createIntentSummary(
        'folks-finance',
        request.action.type,
        request.sourceAssetId,
        targetAssetId,
        request.createdAt,
        request.action.type === 'lend'
          ? `Supply ${request.sourceAssetId} into Folks Finance`
          : `Withdraw ${request.sourceAssetId} from Folks Finance`,
        [
          {
            kind: 'asset_transfer',
            description:
              request.action.type === 'lend'
                ? `Transfer ${request.sourceAssetId} into the Folks lending market`
                : `Receive ${request.sourceAssetId} from the Folks lending market`,
            ...(options.config.assetIds[request.sourceAssetId] !== undefined
              ? { assetId: options.config.assetIds[request.sourceAssetId] }
              : {}),
            amount: request.quote?.amountIn ?? request.guardrails?.minBalance,
          },
          {
            kind: 'app_call',
            description:
              request.action.type === 'lend'
                ? 'Invoke the Folks supply application'
                : 'Invoke the Folks withdraw application',
            ...(lendingPoolAppId !== undefined ? { appId: lendingPoolAppId } : {}),
            note: 'The adapter returns an intent only; signing and submission remain external',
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
      if (typeof record.withdrawableAmount !== 'string' || typeof record.suppliedAmount !== 'string') {
        return undefined
      }

      return {
        assetId: request.sourceAssetId,
        availableBalance: record.withdrawableAmount,
        positionSize: record.suppliedAmount,
        observedAt: request.observedAt,
      }
    },
    describeFailure(error): ProtocolFailureDescriptor {
      const statusCode = extractStatusCode(error)

      if (statusCode === 404) {
        return createFailureDescriptor('FOLKS_MARKET_NOT_FOUND', 'Folks market was not found for the requested asset', false, error)
      }

      if (statusCode === 429 || (statusCode !== undefined && statusCode >= 500)) {
        return createFailureDescriptor('FOLKS_TEMPORARY_FAILURE', 'Folks temporarily failed to respond', true, error)
      }

      return createFailureDescriptor(
        'FOLKS_UNKNOWN_FAILURE',
        error instanceof Error ? error.message : 'Unknown Folks adapter failure',
        false,
        error,
      )
    },
  }
}
