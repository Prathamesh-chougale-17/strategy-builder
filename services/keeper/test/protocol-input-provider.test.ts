import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { createBufferedLogger } from '@strategy-builder/test-helpers'
import { createMockProtocolAdapter, createProtocolAdapterRegistry } from '@strategy-builder/protocol-adapters'

import { createProtocolInputProvider } from '../src/adapters/protocol-input-provider.js'
import { createActiveStrategyRecord } from './support/fixtures.js'

const fixturePath = fileURLToPath(new URL('../examples/local-inputs.json', import.meta.url))

describe('protocol input provider', () => {
  it('builds deterministic keeper inputs from mock adapters', async () => {
    const { logger } = createBufferedLogger('keeper-protocol-input-provider')
    const registry = createProtocolAdapterRegistry([
      createMockProtocolAdapter({
        fixturePath,
        protocolId: 'tinyman',
      }),
      createMockProtocolAdapter({
        fixturePath,
        protocolId: 'folks-finance',
      }),
    ])
    const provider = createProtocolInputProvider({
      logger,
      now: () => '2026-04-15T02:05:00.000Z',
      registry,
    })

    const bundle = await provider.loadInputs([createActiveStrategyRecord({ fixtureName: 'algo-price-hedge' })])

    expect(bundle.loadedAt).toBe('2026-04-15T02:05:00.000Z')
    expect(bundle.metrics).toEqual([
      expect.objectContaining({
        metricId: 'price',
        observedAt: '2026-04-15T02:05:00.000Z',
        value: '0.16',
      }),
    ])
    expect(bundle.assets).toEqual([
      expect.objectContaining({
        assetId: 'algo',
        availableBalance: '250',
        observedAt: '2026-04-15T02:05:00.000Z',
      }),
    ])
    expect(bundle.protocols).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          checkedAt: '2026-04-15T02:05:00.000Z',
          protocolId: 'tinyman',
          status: 'ready',
        }),
        expect.objectContaining({
          checkedAt: '2026-04-15T02:05:00.000Z',
          protocolId: 'folks-finance',
          status: 'ready',
        }),
      ]),
    )
    expect(bundle.quotes).toEqual([
      expect.objectContaining({
        protocolId: 'tinyman',
        quotedAt: '2026-04-15T02:05:00.000Z',
        sourceAssetId: 'algo',
        targetAssetId: 'usdc',
      }),
    ])
  })
})
