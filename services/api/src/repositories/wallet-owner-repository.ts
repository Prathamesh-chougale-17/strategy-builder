import type { ApiPrismaClient } from '../lib/prisma.js'

export function createWalletOwnerRepository(prisma: ApiPrismaClient) {
  return {
    async findOrCreateByAddress(walletAddress: string) {
      return prisma.walletOwner.upsert({
        where: { walletAddress },
        update: {},
        create: {
          walletAddress,
        },
      })
    },
  }
}

export type WalletOwnerRepository = ReturnType<typeof createWalletOwnerRepository>
