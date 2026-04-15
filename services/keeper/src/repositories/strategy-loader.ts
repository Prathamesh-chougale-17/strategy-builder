import { StrategyDefinitionSchema } from '@strategy-builder/shared-domain'

import type { KeeperPrismaClient } from '../lib/prisma.js'
import type { ActiveStrategyRecord } from '../evaluator/types.js'

export interface StrategyLoaderRepository {
  listActiveStrategies(): Promise<ActiveStrategyRecord[]>
}

export function createStrategyLoaderRepository(prisma: KeeperPrismaClient): StrategyLoaderRepository {
  return {
    async listActiveStrategies(): Promise<ActiveStrategyRecord[]> {
      const rows = await prisma.strategy.findMany({
        where: {
          status: 'active',
          currentVersionId: {
            not: null,
          },
        },
        include: {
          owner: true,
          currentVersion: true,
          executionProposals: {
            take: 1,
            orderBy: {
              proposedAt: 'desc',
            },
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
      })

      return rows.map((row) => {
        const currentVersion = row.currentVersion

        if (!currentVersion) {
          throw new Error(`Strategy ${row.id} is missing currentVersion`)
        }

        return {
          id: row.id,
          currentVersionId: currentVersion.id,
          currentVersionNumber: currentVersion.versionNumber,
          definition: StrategyDefinitionSchema.parse(currentVersion.definitionJson),
          strategyHash: currentVersion.strategyHash,
          walletAddress: row.owner.walletAddress,
          ...(row.executionProposals[0] ? { latestProposalAt: row.executionProposals[0].proposedAt.toISOString() } : {}),
        }
      })
    },
  }
}
