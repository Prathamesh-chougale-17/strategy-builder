import type { AppLogger } from '@strategy-builder/logger'
import {
  createFolksAdapter,
  createMockProtocolAdapter,
  createProtocolAdapterRegistry,
  createTinymanAdapter,
  getProtocolAdapterEnvironmentConfig,
  type FolksAdapterClient,
  type ProtocolAdapterRegistry,
  type ProtocolAdapterNetwork,
  type TinymanAdapterClient,
} from '@strategy-builder/protocol-adapters'

export interface KeeperProtocolRegistryOptions {
  adapterMode: 'mock' | 'real'
  fixturePath: string
  logger: AppLogger
  network: ProtocolAdapterNetwork
}

function createUnsupportedTinymanClient(): TinymanAdapterClient {
  return {
    getMarketSnapshot() {
      return Promise.reject(
        new Error('Tinyman live transport is not configured yet; use KEEPER_ADAPTER_MODE=mock for local keeper runs'),
      )
    },
    getSwapQuote() {
      return Promise.reject(
        new Error('Tinyman live transport is not configured yet; use KEEPER_ADAPTER_MODE=mock for local keeper runs'),
      )
    },
  }
}

function createUnsupportedFolksClient(): FolksAdapterClient {
  return {
    getActionQuote() {
      return Promise.reject(
        new Error(
          'Folks Finance live transport is not configured yet; use KEEPER_ADAPTER_MODE=mock for local keeper runs',
        ),
      )
    },
    getMarketSnapshot() {
      return Promise.reject(
        new Error(
          'Folks Finance live transport is not configured yet; use KEEPER_ADAPTER_MODE=mock for local keeper runs',
        ),
      )
    },
  }
}

export function createKeeperProtocolAdapterRegistry(options: KeeperProtocolRegistryOptions): ProtocolAdapterRegistry {
  if (options.adapterMode === 'mock') {
    return createProtocolAdapterRegistry([
      createMockProtocolAdapter({
        fixturePath: options.fixturePath,
        protocolId: 'tinyman',
      }),
      createMockProtocolAdapter({
        fixturePath: options.fixturePath,
        protocolId: 'folks-finance',
      }),
    ])
  }

  options.logger.warn(
    {
      adapterMode: options.adapterMode,
      network: options.network,
    },
    'Keeper real adapter mode is enabled without live SDK transport wiring; protocol requests will fail closed',
  )

  return createProtocolAdapterRegistry([
    createTinymanAdapter({
      client: createUnsupportedTinymanClient(),
      config: getProtocolAdapterEnvironmentConfig('tinyman', options.network),
    }),
    createFolksAdapter({
      client: createUnsupportedFolksClient(),
      config: getProtocolAdapterEnvironmentConfig('folks-finance', options.network),
    }),
  ])
}
