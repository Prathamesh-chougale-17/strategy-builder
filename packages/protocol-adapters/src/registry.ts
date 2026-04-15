import type { SupportedProtocolId } from '@strategy-builder/shared-domain'

import type { ProtocolAdapter } from './interfaces.js'

export interface ProtocolAdapterRegistry {
  get(protocolId: SupportedProtocolId): ProtocolAdapter | undefined
  list(): ProtocolAdapter[]
  require(protocolId: SupportedProtocolId): ProtocolAdapter
}

export function createProtocolAdapterRegistry(adapters: readonly ProtocolAdapter[]): ProtocolAdapterRegistry {
  const adaptersById = new Map(adapters.map((adapter) => [adapter.getProtocolId(), adapter]))

  return {
    get(protocolId) {
      return adaptersById.get(protocolId)
    },
    list() {
      return [...adaptersById.values()]
    },
    require(protocolId) {
      const adapter = adaptersById.get(protocolId)

      if (!adapter) {
        throw new Error(`Protocol adapter ${protocolId} is not registered`)
      }

      return adapter
    },
  }
}
