import type { ApiPrismaClient } from '../lib/prisma.js'

export function createSupportedConfigRepository(prisma: ApiPrismaClient) {
  return {
    async findAssetsByIds(assetIds: readonly string[]) {
      return prisma.supportedAssetConfig.findMany({
        where: {
          assetId: {
            in: [...assetIds],
          },
        },
      })
    },
    async findProtocolsByIds(protocolIds: readonly string[]) {
      return prisma.supportedProtocolConfig.findMany({
        where: {
          protocolId: {
            in: [...protocolIds],
          },
        },
      })
    },
  }
}

export type SupportedConfigRepository = ReturnType<typeof createSupportedConfigRepository>
