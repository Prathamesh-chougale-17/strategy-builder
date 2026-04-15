import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { normalizeStrategyDsl } from '@strategy-builder/strategy-dsl'

import { createMockProtocolAdapter } from '../src/mock/adapter.js'

const mockFixturePath = fileURLToPath(new URL('./fixtures/mock-bundle.json', import.meta.url))
const now = '2026-04-15T02:05:00.000Z'
const swapStrategy = normalizeStrategyDsl({
  version: '1.0.0',
  name: 'ALGO swap hedge',
  sourceAssetId: 'algo',
  trigger: {
    metricId: 'price',
    operator: 'lt',
    threshold: '0.18',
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
    maxSlippageBps: 100,
    cooldownSeconds: 600,
    minBalance: '25',
    maxPositionSize: '250',
  },
})

describe('mock protocol adapter', () => {
  it('loads deterministic fixture-backed inputs and quotes', async () => {
    const adapter = createMockProtocolAdapter({
      fixturePath: mockFixturePath,
      protocolId: 'tinyman',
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
        observedAt: now,
        value: '0.16',
      }),
    ])
    expect(inputs.assets).toEqual([
      expect.objectContaining({
        assetId: 'algo',
        availableBalance: '250',
        observedAt: now,
      }),
    ])
    expect(inputs.protocols).toEqual([
      expect.objectContaining({
        checkedAt: now,
        protocolId: 'tinyman',
        status: 'ready',
      }),
    ])
    expect(quote).toEqual(
      expect.objectContaining({
        protocolId: 'tinyman',
        sourceAssetId: 'algo',
        targetAssetId: 'usdc',
        amountIn: '25',
        amountOut: '39.6',
        priceImpactBps: 14,
        quotedAt: now,
      }),
    )
  })

  it('builds deterministic mock intents', async () => {
    const adapter = createMockProtocolAdapter({
      fixturePath: mockFixturePath,
      protocolId: 'tinyman',
    })

    const intent = await adapter.buildIntent({
      action: swapStrategy.branches.ifTrue,
      createdAt: now,
      guardrails: swapStrategy.guardrails,
      sourceAssetId: 'algo',
      walletAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    })

    expect(intent).toMatchObject({
      protocolId: 'tinyman',
      actionType: 'swap',
      sourceAssetId: 'algo',
      targetAssetId: 'usdc',
      summary: 'Mock swap intent for algo',
    })
    expect(intent.steps).toEqual([
      expect.objectContaining({
        kind: 'protocol_operation',
      }),
    ])
  })
})
