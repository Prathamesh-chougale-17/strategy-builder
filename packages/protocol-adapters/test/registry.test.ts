import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { createMockProtocolAdapter } from '../src/mock/adapter.js'
import { createProtocolAdapterRegistry } from '../src/registry.js'

const mockFixturePath = fileURLToPath(new URL('./fixtures/mock-bundle.json', import.meta.url))

describe('protocol adapter registry', () => {
  it('indexes adapters by protocol id', () => {
    const registry = createProtocolAdapterRegistry([
      createMockProtocolAdapter({
        fixturePath: mockFixturePath,
        protocolId: 'tinyman',
      }),
      createMockProtocolAdapter({
        fixturePath: mockFixturePath,
        protocolId: 'folks-finance',
      }),
    ])

    expect(registry.list()).toHaveLength(2)
    expect(registry.require('tinyman').getSupportedActions()).toEqual(['swap'])
    expect(registry.require('folks-finance').getSupportedActions()).toEqual(['lend', 'withdraw'])
  })
})
