import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it, vi } from 'vitest'

import { ActionQuoteSchema, ProtocolFailureDescriptorSchema } from '@strategy-builder/shared-domain'
import { normalizeStrategyDsl } from '@strategy-builder/strategy-dsl'

import { createFolksAdapter, type FolksActionQuote, type FolksMarketSnapshot } from '../src/folks/adapter.js'
import { getProtocolAdapterEnvironmentConfig } from '../src/protocol-config.js'

const marketFixture = JSON.parse(
  readFileSync(fileURLToPath(new URL('./fixtures/folks-market.json', import.meta.url)), 'utf8'),
) as FolksMarketSnapshot
const quoteFixture = JSON.parse(
  readFileSync(fileURLToPath(new URL('./fixtures/folks-quote.json', import.meta.url)), 'utf8'),
) as FolksActionQuote
const now = '2026-04-15T02:05:00.000Z'
const lendingStrategy = normalizeStrategyDsl({
  version: '1.0.0',
  name: 'Folks yield floor',
  sourceAssetId: 'algo',
  trigger: {
    metricId: 'supply_apy',
    operator: 'gte',
    threshold: '0.05',
  },
  branches: {
    ifTrue: {
      type: 'lend',
      protocolId: 'folks-finance',
      targetAssetId: 'algo',
    },
    ifFalse: {
      type: 'withdraw',
      protocolId: 'folks-finance',
      targetAssetId: 'algo',
    },
  },
  guardrails: {
    maxSlippageBps: 100,
    cooldownSeconds: 600,
    minBalance: '25',
    maxPositionSize: '250',
  },
})

describe('Folks adapter', () => {
  it('normalizes market inputs and lending quotes', async () => {
    const client = {
      getMarketSnapshot: vi.fn().mockResolvedValue(marketFixture),
      getActionQuote: vi.fn().mockResolvedValue(quoteFixture),
    }
    const adapter = createFolksAdapter({
      client,
      config: getProtocolAdapterEnvironmentConfig('folks-finance', 'mainnet'),
    })

    const inputs = await adapter.fetchMetricInputs({
      now,
      strategy: lendingStrategy,
    })
    const quote = await adapter.quoteAction({
      action: lendingStrategy.branches.ifTrue,
      amount: '25',
      now,
      sourceAssetId: 'algo',
    })

    expect(inputs.metrics).toEqual([
      expect.objectContaining({
        metricId: 'supply_apy',
        value: '0.058',
      }),
    ])
    expect(inputs.protocols).toEqual([
      expect.objectContaining({
        protocolId: 'folks-finance',
        status: 'ready',
      }),
    ])
    expect(ActionQuoteSchema.parse(quote)).toMatchObject({
      amountIn: '25',
      amountOut: '25',
    })
    expect(client.getActionQuote).toHaveBeenCalledWith({
      actionType: 'lend',
      amount: '25',
      assetId: 'algo',
    })
  })

  it('reports invalid protocol state when the market is inactive', async () => {
    const adapter = createFolksAdapter({
      client: {
        getMarketSnapshot: vi.fn().mockResolvedValue({
          ...marketFixture,
          marketActive: false,
        }),
        getActionQuote: vi.fn().mockResolvedValue(quoteFixture),
      },
      config: getProtocolAdapterEnvironmentConfig('folks-finance', 'mainnet'),
    })

    const preconditions = await adapter.validatePreconditions({
      action: lendingStrategy.branches.ifTrue,
      guardrails: lendingStrategy.guardrails,
      now,
      sourceAssetId: 'algo',
    })

    expect(preconditions.protocolState.status).toBe('invalid')
    expect(preconditions.checks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'protocol_state',
          status: 'fail',
        }),
      ]),
    )
  })

  it('builds a Folks lending intent using centralized config', async () => {
    const adapter = createFolksAdapter({
      client: {
        getMarketSnapshot: vi.fn().mockResolvedValue(marketFixture),
        getActionQuote: vi.fn().mockResolvedValue(quoteFixture),
      },
      config: getProtocolAdapterEnvironmentConfig('folks-finance', 'mainnet'),
    })

    const intent = await adapter.buildIntent({
      action: lendingStrategy.branches.ifTrue,
      createdAt: now,
      guardrails: lendingStrategy.guardrails,
      quote: ActionQuoteSchema.parse({
        protocolId: 'folks-finance',
        sourceAssetId: 'algo',
        targetAssetId: 'algo',
        quotedAt: quoteFixture.quotedAt,
        amountIn: quoteFixture.amountIn,
        amountOut: quoteFixture.amountOut,
      }),
      sourceAssetId: 'algo',
      walletAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    })

    expect(intent.steps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'app_call',
          appId: 971368268,
        }),
      ]),
    )
  })

  it('maps protocol failures into normalized descriptors', () => {
    const adapter = createFolksAdapter({
      client: {
        getMarketSnapshot: vi.fn(),
        getActionQuote: vi.fn(),
      },
      config: getProtocolAdapterEnvironmentConfig('folks-finance', 'mainnet'),
    })

    expect(ProtocolFailureDescriptorSchema.parse(adapter.describeFailure({ statusCode: 404 }))).toMatchObject({
      code: 'FOLKS_MARKET_NOT_FOUND',
      retryable: false,
    })
    expect(ProtocolFailureDescriptorSchema.parse(adapter.describeFailure({ statusCode: 502 }))).toMatchObject({
      code: 'FOLKS_TEMPORARY_FAILURE',
      retryable: true,
    })
  })
})
