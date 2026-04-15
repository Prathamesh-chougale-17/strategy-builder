import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { supportedAssets, supportedProtocols } from '@strategy-builder/shared-domain'
import { PrismaClient } from '../generated/prisma/client'

const defaultDatabaseUrl = 'postgresql://strategy_builder:strategy_builder@127.0.0.1:5433/strategy_builder'
const connectionString = process.env.DATABASE_URL ?? defaultDatabaseUrl

const adapter = new PrismaPg({ connectionString })
const prisma = new PrismaClient({ adapter })

export async function seedRuntimeConfig(prismaClient: PrismaClient): Promise<void> {
  for (const asset of supportedAssets) {
    await prismaClient.supportedAssetConfig.upsert({
      where: { assetId: asset.id },
      update: {
        symbol: asset.symbol,
        displayName: asset.displayName,
        chain: asset.chain,
        kind: asset.kind,
        decimals: asset.decimals,
        isStablecoin: asset.isStablecoin,
        isEnabled: asset.isMvpEnabled,
      },
      create: {
        assetId: asset.id,
        symbol: asset.symbol,
        displayName: asset.displayName,
        chain: asset.chain,
        kind: asset.kind,
        decimals: asset.decimals,
        isStablecoin: asset.isStablecoin,
        isEnabled: asset.isMvpEnabled,
      },
    })
  }

  for (const protocol of supportedProtocols) {
    await prismaClient.supportedProtocolConfig.upsert({
      where: { protocolId: protocol.id },
      update: {
        displayName: protocol.displayName,
        category: protocol.category,
        supportedActionTypes: protocol.supportedActionTypes,
        isEnabled: protocol.isMvpEnabled,
      },
      create: {
        protocolId: protocol.id,
        displayName: protocol.displayName,
        category: protocol.category,
        supportedActionTypes: protocol.supportedActionTypes,
        isEnabled: protocol.isMvpEnabled,
      },
    })
  }
}

async function main(): Promise<void> {
  await seedRuntimeConfig(prisma)
}

main()
  .catch(async (error) => {
    console.error('Prisma seed failed', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
