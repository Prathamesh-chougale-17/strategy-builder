import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it, vi } from 'vitest'

import { ActionQuoteSchema, ProtocolFailureDescriptorSchema } from '@strategy-builder/shared-domain'
import { normalizeStrategyDsl } from '@strategy-builder/strategy-dsl'

import { getProtocolAdapterEnvironmentConfig } from '../src/protocol-config.js'
import { createTinymanAdapter, type TinymanMarketSnapshot, type TinymanSwapQuote } from '../src/tinyman/adapter.js'

const marketFixture = JSON.parse(
  readFileSync(fileURLToPath(new URL('./fixtures/tinyman-market.json', import.meta.url)), 'utf8'),
) as TinymanMarketSnapshot
const quoteFixture = JSON.parse(
  readFileSync(fileURLToPath(new URL('./fixtures/tinyman-quote.json', import.meta.url)), 'utf8'),
) as TinymanSwapQuote
const now = '2026-04-15T02:05:00.000Z'
const swapStrategy = normalizeStrategyDsl({
  version: '1.0.0',
  name: 'Tinyman swap hedge',
  sourceAssetId: 'algo',
  trigger: {
    metricId: 'price',
    operator: 'lt',
    threshold: '0.2',
  },
  branches: {
    ifTrue: {
      type: 'swap',
      protocolId: 'tinyman',
      targetAssetId: 'usdc',
    },
    ifFalse: {
      type: 'lend',
      protocolId: 'folks-finance',
      targetAssetId: 'algo',
    },
  },
  guardrails: {
    maxSlippageBps: 50,
    cooldownSeconds: 900,
    minBalance: '25',
    maxPositionSize: '250',
  },
})

describe('Tinyman adapter', () => {
  it('normalizes market inputs and swap quotes', async () => {
    const client = {
      getMarketSnapshot: vi.fn().mockResolvedValue(marketFixture),
      getSwapQuote: vi.fn().mockResolvedValue(quoteFixture),
    }
    const adapter = createTinymanAdapter({
      client,
      config: getProtocolAdapterEnvironmentConfig('tinyman', 'mainnet'),
    })

    const inputs = await adapter.fetchMetricInputs({
      now,
      strategy: swapStrategy,
    })
    const quote = await adapter.quoteAction({
      action: swapStrategy.branches.ifTrue,
      amount: '25',
      now,
      sourceAssetId: 'algo',
    })

    expect(inputs.metrics).toEqual([
      expect.objectContaining({
        metricId: 'price',
        value: '0.19',
      }),
    ])
    expect(inputs.protocols).toEqual([
      expect.objectContaining({
        protocolId: 'tinyman',
        status: 'ready',
      }),
    ])
    expect(ActionQuoteSchema.parse(quote)).toMatchObject({
      amountIn: '25',
      amountOut: '39.75',
      priceImpactBps: 22,
    })
    expect(client.getMarketSnapshot).toHaveBeenCalledWith({
      sourceAssetId: 'algo',
      strategyName: 'Tinyman swap hedge',
      targetAssetId: 'usdc',
    })
  })

  it('fails slippage preconditions when the quote exceeds the guardrail', async () => {
    const adapter = createTinymanAdapter({
      client: {
        getMarketSnapshot: vi.fn().mockResolvedValue(marketFixture),
        getSwapQuote: vi.fn().mockResolvedValue(quoteFixture),
      },
      config: getProtocolAdapterEnvironmentConfig('tinyman', 'mainnet'),
    })

    const preconditions = await adapter.validatePreconditions({
      action: swapStrategy.branches.ifTrue,
      guardrails: swapStrategy.guardrails,
      now,
      quote: ActionQuoteSchema.parse({
        protocolId: 'tinyman',
        sourceAssetId: 'algo',
        targetAssetId: 'usdc',
        quotedAt: now,
        amountIn: '25',
        amountOut: '39.75',
        priceImpactBps: 75,
      }),
      sourceAssetId: 'algo',
    })

    expect(preconditions.checks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'quote_freshness',
          status: 'fail',
        }),
      ]),
    )
  })

  it('builds a Tinyman transaction intent using centralized config', async () => {
    const adapter = createTinymanAdapter({
      client: {
        getMarketSnapshot: vi.fn().mockResolvedValue(marketFixture),
        getSwapQuote: vi.fn().mockResolvedValue(quoteFixture),
      },
      config: getProtocolAdapterEnvironmentConfig('tinyman', 'mainnet'),
    })

    const intent = await adapter.buildIntent({
      action: swapStrategy.branches.ifTrue,
      createdAt: now,
      guardrails: swapStrategy.guardrails,
      quote: ActionQuoteSchema.parse({
        protocolId: 'tinyman',
        sourceAssetId: 'algo',
        targetAssetId: 'usdc',
        quotedAt: quoteFixture.quotedAt,
        amountIn: quoteFixture.amountIn,
        amountOut: quoteFixture.amountOut,
        priceImpactBps: quoteFixture.priceImpactBps,
      }),
      sourceAssetId: 'algo',
      walletAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    })

    expect(intent.steps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'app_call',
          appId: 1002541853,
        }),
        expect.objectContaining({
          kind: 'asset_transfer',
          assetId: 31566704,
        }),
      ]),
    )
  })

  it('maps protocol failures into normalized descriptors', () => {
    const adapter = createTinymanAdapter({
      client: {
        getMarketSnapshot: vi.fn(),
        getSwapQuote: vi.fn(),
      },
      config: getProtocolAdapterEnvironmentConfig('tinyman', 'mainnet'),
    })

    expect(ProtocolFailureDescriptorSchema.parse(adapter.describeFailure({ status: 404 }))).toMatchObject({
      code: 'TINYMAN_POOL_NOT_FOUND',
      retryable: false,
    })
    expect(ProtocolFailureDescriptorSchema.parse(adapter.describeFailure({ status: 503 }))).toMatchObject({
      code: 'TINYMAN_TEMPORARY_FAILURE',
      retryable: true,
    })
  })
})
