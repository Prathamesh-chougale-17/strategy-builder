import {
  createMockProtocolAdapter,
  createProtocolAdapterRegistry,
  type ProtocolAdapterRegistry,
} from '@strategy-builder/protocol-adapters'

export function createApiProtocolAdapterRegistry(): ProtocolAdapterRegistry {
  return createProtocolAdapterRegistry([
    createMockProtocolAdapter({
      fixturePath: 'services/keeper/examples/local-inputs.json',
      protocolId: 'tinyman',
    }),
    createMockProtocolAdapter({
      fixturePath: 'services/keeper/examples/local-inputs.json',
      protocolId: 'folks-finance',
    }),
  ])
}
