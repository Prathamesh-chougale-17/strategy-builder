import type { StrategyStatus } from '@strategy-builder/shared-domain'
import type { StrategyDsl } from '@strategy-builder/strategy-dsl'

import type { Prisma } from '../../generated/prisma/client'
import type { ApiPrismaClient } from '../lib/prisma.js'

const strategySummaryArgs = {
  include: {
    owner: true,
    currentVersion: true,
  },
} as const satisfies Prisma.StrategyDefaultArgs

const strategyDetailArgs = {
  include: {
    owner: true,
    currentVersion: true,
    versions: {
      orderBy: {
        versionNumber: 'desc',
      },
    },
  },
} as const satisfies Prisma.StrategyDefaultArgs

export type StrategySummaryRecord = Prisma.StrategyGetPayload<typeof strategySummaryArgs>

export type StrategyDetailRecord = Prisma.StrategyGetPayload<typeof strategyDetailArgs>

export interface StrategyFilters {
  status?: StrategyStatus
}

export interface CreateStrategyVersionInput {
  canonicalJson: string
  definition: StrategyDsl
  strategyHash: string
}

export interface CreateStrategyInput extends CreateStrategyVersionInput {
  ownerId: string
  status: StrategyStatus
}

export type UpdateStrategyDefinitionInput = CreateStrategyVersionInput

export function createStrategyRepository(prisma: ApiPrismaClient) {
  return {
    async list(filters: StrategyFilters): Promise<StrategySummaryRecord[]> {
      const where: Prisma.StrategyWhereInput = {}

      if (filters.status) {
        where.status = filters.status
      }

      return prisma.strategy.findMany({
        where,
        ...strategySummaryArgs,
        orderBy: {
          createdAt: 'desc',
        },
      })
    },

    async findById(id: string): Promise<StrategyDetailRecord | null> {
      return prisma.strategy.findUnique({
        where: { id },
        ...strategyDetailArgs,
      })
    },

    async create(input: CreateStrategyInput): Promise<StrategyDetailRecord> {
      return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const strategy = await tx.strategy.create({
          data: {
            ownerId: input.ownerId,
            status: input.status,
            name: input.definition.name,
            description: input.definition.description ?? null,
            sourceAssetId: input.definition.sourceAssetId,
          },
        })

        const version = await tx.strategyVersion.create({
          data: {
            strategyId: strategy.id,
            versionNumber: 1,
            dslVersion: input.definition.version,
            definitionJson: input.definition as Prisma.InputJsonValue,
            canonicalJson: input.canonicalJson,
            strategyHash: input.strategyHash,
          },
        })

        return tx.strategy.update({
          where: { id: strategy.id },
          data: {
            currentVersionId: version.id,
          },
          ...strategyDetailArgs,
        })
      })
    },

    async replaceDefinition(id: string, input: UpdateStrategyDefinitionInput): Promise<StrategyDetailRecord | null> {
      return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const existing = await tx.strategy.findUnique({
          where: { id },
          ...strategyDetailArgs,
        })

        if (!existing) {
          return null
        }

        const currentVersion = existing.currentVersion
        if (!currentVersion) {
          throw new Error(`Strategy ${id} is missing its current version`)
        }

        if (currentVersion.canonicalJson === input.canonicalJson) {
          return existing
        }

        const nextVersionNumber = currentVersion.versionNumber + 1
        const version = await tx.strategyVersion.create({
          data: {
            strategyId: existing.id,
            versionNumber: nextVersionNumber,
            dslVersion: input.definition.version,
            definitionJson: input.definition as Prisma.InputJsonValue,
            canonicalJson: input.canonicalJson,
            strategyHash: input.strategyHash,
          },
        })

        return tx.strategy.update({
          where: { id: existing.id },
          data: {
            name: input.definition.name,
            description: input.definition.description ?? null,
            sourceAssetId: input.definition.sourceAssetId,
            currentVersionId: version.id,
          },
          ...strategyDetailArgs,
        })
      })
    },

    async updateStatus(id: string, status: StrategyStatus, pausedAt: Date | null): Promise<StrategyDetailRecord | null> {
      return prisma.strategy.update({
        where: { id },
        data: {
          status,
          pausedAt,
        },
        ...strategyDetailArgs,
      })
    },
  }
}

export type StrategyRepository = ReturnType<typeof createStrategyRepository>
