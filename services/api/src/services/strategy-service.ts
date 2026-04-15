import type { SupportedAssetConfig, SupportedProtocolConfig } from '../../generated/prisma/client'
import type { StrategyStatus } from '@strategy-builder/shared-domain'

import { ConflictError, NotFoundError, RequestValidationError, type ErrorDetail } from '../errors/app-error.js'
import { mapStrategyDetail, mapStrategySummary, type StrategyDetailDto, type StrategySummaryDto } from '../dto/strategy.js'
import type { StrategyRepository } from '../repositories/strategy-repository.js'
import type { SupportedConfigRepository } from '../repositories/supported-config-repository.js'
import type { WalletOwnerRepository } from '../repositories/wallet-owner-repository.js'
import type { CreateStrategyInput, UpdateStrategyInput } from '../schemas/strategy.js'

export interface StrategyService {
  create(input: CreateStrategyInput): Promise<StrategyDetailDto>
  getById(id: string): Promise<StrategyDetailDto>
  list(status?: StrategyStatus): Promise<StrategySummaryDto[]>
  pause(id: string): Promise<StrategyDetailDto>
  unpause(id: string): Promise<StrategyDetailDto>
  update(id: string, input: UpdateStrategyInput): Promise<StrategyDetailDto>
}

interface StrategyServiceDependencies {
  strategyRepository: StrategyRepository
  supportedConfigRepository: SupportedConfigRepository
  walletOwnerRepository: WalletOwnerRepository
}

type StrategyDefinitionInput = CreateStrategyInput['definition']

function buildRuntimeConfigIssues(
  definition: StrategyDefinitionInput,
  enabledAssets: ReadonlyMap<string, SupportedAssetConfig>,
  enabledProtocols: ReadonlyMap<string, SupportedProtocolConfig>,
): ErrorDetail[] {
  const issues: ErrorDetail[] = []

  if (!enabledAssets.has(definition.sourceAssetId)) {
    issues.push({
      path: 'definition.sourceAssetId',
      code: 'runtime_config_missing',
      message: `${definition.sourceAssetId} is not enabled in the runtime asset configuration`,
    })
  }

  for (const [branchName, action] of [
    ['ifTrue', definition.branches.ifTrue] as const,
    ['ifFalse', definition.branches.ifFalse] as const,
  ]) {
    if (!enabledProtocols.has(action.protocolId)) {
      issues.push({
        path: `definition.branches.${branchName}.protocolId`,
        code: 'runtime_config_missing',
        message: `${action.protocolId} is not enabled in the runtime protocol configuration`,
      })
    }

    if (!enabledAssets.has(action.targetAssetId)) {
      issues.push({
        path: `definition.branches.${branchName}.targetAssetId`,
        code: 'runtime_config_missing',
        message: `${action.targetAssetId} is not enabled in the runtime asset configuration`,
      })
    }
  }

  return issues
}

async function ensureDefinitionRuntimeSupport(
  definition: StrategyDefinitionInput,
  supportedConfigRepository: SupportedConfigRepository,
): Promise<void> {
  const assetIds = [...new Set([definition.sourceAssetId, definition.branches.ifTrue.targetAssetId, definition.branches.ifFalse.targetAssetId])]
  const protocolIds = [...new Set([definition.branches.ifTrue.protocolId, definition.branches.ifFalse.protocolId])]

  const [assets, protocols] = await Promise.all([
    supportedConfigRepository.findAssetsByIds(assetIds),
    supportedConfigRepository.findProtocolsByIds(protocolIds),
  ])

  const enabledAssets = new Map<string, SupportedAssetConfig>(
    assets
      .filter((asset: SupportedAssetConfig) => asset.isEnabled)
      .map((asset: SupportedAssetConfig) => [asset.assetId, asset]),
  )
  const enabledProtocols = new Map<string, SupportedProtocolConfig>(
    protocols
      .filter((protocol: SupportedProtocolConfig) => protocol.isEnabled)
      .map((protocol: SupportedProtocolConfig) => [protocol.protocolId, protocol]),
  )
  const issues = buildRuntimeConfigIssues(definition, enabledAssets, enabledProtocols)

  if (issues.length > 0) {
    throw new RequestValidationError('Strategy definition references disabled runtime configuration', issues)
  }
}

export function createStrategyService(dependencies: StrategyServiceDependencies): StrategyService {
  return {
    async create(input) {
      await ensureDefinitionRuntimeSupport(input.definition, dependencies.supportedConfigRepository)
      const owner = await dependencies.walletOwnerRepository.findOrCreateByAddress(input.walletAddress)
      const strategy = await dependencies.strategyRepository.create({
        ownerId: owner.id,
        status: input.status,
        definition: input.definition,
        canonicalJson: input.canonicalJson,
        strategyHash: input.strategyHash,
      })

      return mapStrategyDetail(strategy)
    },

    async getById(id) {
      const strategy = await dependencies.strategyRepository.findById(id)

      if (!strategy) {
        throw new NotFoundError(`Strategy ${id} was not found`)
      }

      return mapStrategyDetail(strategy)
    },

    async list(status) {
      const strategies = await dependencies.strategyRepository.list(status ? { status } : {})
      return strategies.map(mapStrategySummary)
    },

    async pause(id) {
      const strategy = await dependencies.strategyRepository.findById(id)

      if (!strategy) {
        throw new NotFoundError(`Strategy ${id} was not found`)
      }

      if (strategy.status === 'archived') {
        throw new ConflictError(`Strategy ${id} is archived and cannot be paused`)
      }

      if (strategy.status === 'paused') {
        return mapStrategyDetail(strategy)
      }

      const updated = await dependencies.strategyRepository.updateStatus(id, 'paused', new Date())

      if (!updated) {
        throw new NotFoundError(`Strategy ${id} was not found`)
      }

      return mapStrategyDetail(updated)
    },

    async unpause(id) {
      const strategy = await dependencies.strategyRepository.findById(id)

      if (!strategy) {
        throw new NotFoundError(`Strategy ${id} was not found`)
      }

      if (strategy.status === 'archived') {
        throw new ConflictError(`Strategy ${id} is archived and cannot be unpaused`)
      }

      if (strategy.status === 'active') {
        return mapStrategyDetail(strategy)
      }

      const updated = await dependencies.strategyRepository.updateStatus(id, 'active', null)

      if (!updated) {
        throw new NotFoundError(`Strategy ${id} was not found`)
      }

      return mapStrategyDetail(updated)
    },

    async update(id, input) {
      const existing = await dependencies.strategyRepository.findById(id)

      if (!existing) {
        throw new NotFoundError(`Strategy ${id} was not found`)
      }

      if (input.walletAddress && existing.owner.walletAddress !== input.walletAddress) {
        throw new ConflictError(`Strategy ${id} cannot be transferred to a different wallet owner in this phase`)
      }

      await ensureDefinitionRuntimeSupport(input.definition, dependencies.supportedConfigRepository)

      const updated = await dependencies.strategyRepository.replaceDefinition(id, {
        definition: input.definition,
        canonicalJson: input.canonicalJson,
        strategyHash: input.strategyHash,
      })

      if (!updated) {
        throw new NotFoundError(`Strategy ${id} was not found`)
      }

      return mapStrategyDetail(updated)
    },
  }
}
