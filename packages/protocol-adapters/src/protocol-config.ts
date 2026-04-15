import { z } from 'zod'

import { SupportedProtocolIdSchema } from '@strategy-builder/shared-domain'

export const ProtocolAdapterNetworkSchema = z.enum(['localnet', 'testnet', 'mainnet'])

const ProtocolAdapterAppIdsSchema = z
  .object({
    algoPoolApp: z.number().int().nonnegative().optional(),
    depositApp: z.number().int().nonnegative().optional(),
    lendingPool: z.number().int().nonnegative().optional(),
    poolManagerApp: z.number().int().nonnegative().optional(),
    swapRouter: z.number().int().nonnegative().optional(),
    usdcPoolApp: z.number().int().nonnegative().optional(),
    validatorApp: z.number().int().nonnegative().optional(),
  })
  .strict()
  .default({})

const ProtocolAdapterAssetIdsSchema = z
  .object({
    algo: z.number().int().nonnegative().default(0),
    usdc: z.number().int().nonnegative().optional(),
  })
  .strict()
  .default({ algo: 0 })

export const ProtocolAdapterEnvironmentConfigSchema = z.object({
  protocolId: SupportedProtocolIdSchema,
  network: ProtocolAdapterNetworkSchema,
  appIds: ProtocolAdapterAppIdsSchema,
  assetIds: ProtocolAdapterAssetIdsSchema,
  endpoints: z.record(z.string(), z.string().trim().min(1)).default({}),
  features: z
    .object({
      enabled: z.boolean().default(true),
    })
    .default({ enabled: true }),
})

export const protocolAdapterConfigCatalog = {
  'tinyman': {
    localnet: ProtocolAdapterEnvironmentConfigSchema.parse({
      protocolId: 'tinyman',
      network: 'localnet',
      assetIds: { algo: 0 },
    }),
    testnet: ProtocolAdapterEnvironmentConfigSchema.parse({
      protocolId: 'tinyman',
      network: 'testnet',
      appIds: {
        validatorApp: 148607000,
      },
      assetIds: { algo: 0 },
    }),
    mainnet: ProtocolAdapterEnvironmentConfigSchema.parse({
      protocolId: 'tinyman',
      network: 'mainnet',
      appIds: {
        validatorApp: 1002541853,
      },
      assetIds: { algo: 0, usdc: 31566704 },
    }),
  },
  'folks-finance': {
    localnet: ProtocolAdapterEnvironmentConfigSchema.parse({
      protocolId: 'folks-finance',
      network: 'localnet',
      assetIds: { algo: 0 },
    }),
    testnet: ProtocolAdapterEnvironmentConfigSchema.parse({
      protocolId: 'folks-finance',
      network: 'testnet',
      assetIds: { algo: 0 },
    }),
    mainnet: ProtocolAdapterEnvironmentConfigSchema.parse({
      protocolId: 'folks-finance',
      network: 'mainnet',
      appIds: {
        algoPoolApp: 971368268,
        depositApp: 971353536,
        lendingPool: 3184333108,
        poolManagerApp: 971350278,
        usdcPoolApp: 971372237,
      },
      assetIds: { algo: 0, usdc: 31566704 },
    }),
  },
} as const

export type ProtocolAdapterNetwork = z.infer<typeof ProtocolAdapterNetworkSchema>
export type ProtocolAdapterEnvironmentConfig = z.infer<typeof ProtocolAdapterEnvironmentConfigSchema>

export function getProtocolAdapterEnvironmentConfig(
  protocolId: keyof typeof protocolAdapterConfigCatalog,
  network: ProtocolAdapterNetwork,
  override?: Partial<ProtocolAdapterEnvironmentConfig>,
): ProtocolAdapterEnvironmentConfig {
  const baseConfig = protocolAdapterConfigCatalog[protocolId][network]

  return ProtocolAdapterEnvironmentConfigSchema.parse({
    ...baseConfig,
    ...override,
    appIds: {
      ...baseConfig.appIds,
      ...(override?.appIds ?? {}),
    },
    assetIds: {
      ...baseConfig.assetIds,
      ...(override?.assetIds ?? {}),
    },
    endpoints: {
      ...baseConfig.endpoints,
      ...(override?.endpoints ?? {}),
    },
    features: {
      ...baseConfig.features,
      ...(override?.features ?? {}),
    },
  })
}
