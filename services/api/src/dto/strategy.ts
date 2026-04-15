import { IsoDatetimeSchema, StrategyDefinitionSchema, StrategyStatusSchema, WalletOwnerSchema } from '@strategy-builder/shared-domain'
import { z } from 'zod'

import type { StrategyDetailRecord, StrategySummaryRecord } from '../repositories/strategy-repository.js'

const StrategyOwnerDtoSchema = WalletOwnerSchema.pick({
  id: true,
  walletAddress: true,
  displayName: true,
  createdAt: true,
})

const StrategyVersionSummaryDtoSchema = z.object({
  id: z.string().trim().min(1).max(120),
  versionNumber: z.number().int().positive(),
  dslVersion: z.string().trim().min(1).max(16),
  strategyHash: z.string().trim().min(1).max(128),
  createdAt: IsoDatetimeSchema,
})

export const StrategySummaryDtoSchema = z.object({
  id: z.string().trim().min(1).max(120),
  ownerId: z.string().trim().min(1).max(120),
  owner: StrategyOwnerDtoSchema,
  status: StrategyStatusSchema,
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().max(280).optional(),
  sourceAssetId: z.string().trim().min(1).max(32),
  currentVersionId: z.string().trim().min(1).max(120),
  currentVersionNumber: z.number().int().positive(),
  currentDslVersion: z.string().trim().min(1).max(16),
  strategyHash: z.string().trim().min(1).max(128),
  createdAt: IsoDatetimeSchema,
  updatedAt: IsoDatetimeSchema,
  pausedAt: IsoDatetimeSchema.optional(),
})

export const StrategyDetailDtoSchema = StrategySummaryDtoSchema.extend({
  definition: StrategyDefinitionSchema,
  versions: z.array(StrategyVersionSummaryDtoSchema).min(1),
})

export type StrategySummaryDto = z.infer<typeof StrategySummaryDtoSchema>
export type StrategyDetailDto = z.infer<typeof StrategyDetailDtoSchema>

function mapBaseStrategy(record: StrategySummaryRecord) {
  const currentVersion = record.currentVersion

  if (!currentVersion) {
    throw new Error(`Strategy ${record.id} is missing its current version`)
  }

  const definition = StrategyDefinitionSchema.parse(currentVersion.definitionJson)

  return {
    id: record.id,
    ownerId: record.ownerId,
    owner: {
      id: record.owner.id,
      walletAddress: record.owner.walletAddress,
      displayName: record.owner.displayName ?? undefined,
      createdAt: record.owner.createdAt.toISOString(),
    },
    status: record.status,
    name: definition.name,
    description: definition.description,
    sourceAssetId: definition.sourceAssetId,
    currentVersionId: currentVersion.id,
    currentVersionNumber: currentVersion.versionNumber,
    currentDslVersion: currentVersion.dslVersion,
    strategyHash: currentVersion.strategyHash,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    pausedAt: record.pausedAt?.toISOString(),
  }
}

export function mapStrategySummary(record: StrategySummaryRecord): StrategySummaryDto {
  return StrategySummaryDtoSchema.parse(mapBaseStrategy(record))
}

export function mapStrategyDetail(record: StrategyDetailRecord): StrategyDetailDto {
  const currentVersion = record.currentVersion

  if (!currentVersion) {
    throw new Error(`Strategy ${record.id} is missing its current version`)
  }

  return StrategyDetailDtoSchema.parse({
    ...mapBaseStrategy(record),
    definition: StrategyDefinitionSchema.parse(currentVersion.definitionJson),
    versions: record.versions.map((version: StrategyDetailRecord['versions'][number]) => ({
      id: version.id,
      versionNumber: version.versionNumber,
      dslVersion: version.dslVersion,
      strategyHash: version.strategyHash,
      createdAt: version.createdAt.toISOString(),
    })),
  })
}
