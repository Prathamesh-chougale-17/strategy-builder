import { randomUUID } from 'node:crypto'

import type { StrategyStatus } from '@strategy-builder/shared-domain'
import type { Prisma } from '../../generated/prisma/client'

import type { ApiPrismaClient } from '../../src/lib/prisma.js'
import { createStrategyRepository } from '../../src/repositories/strategy-repository.js'
import { createWalletOwnerRepository } from '../../src/repositories/wallet-owner-repository.js'
import { buildPersistedStrategyInput, loadStrategyFixture, TEST_WALLET_ADDRESS, type StrategyFixtureName } from './fixtures.js'

interface CreatePersistedStrategyOptions {
  fixtureName?: StrategyFixtureName
  status?: StrategyStatus
  walletAddress?: string
}

interface CreatePersistedExecutionProposalOptions {
  fixtureName?: StrategyFixtureName
  status?: 'pending' | 'prepared' | 'awaiting_user_signature' | 'submitted' | 'confirmed' | 'failed' | 'cancelled'
  walletAddress?: string
}

export async function createPersistedStrategy(
  prisma: ApiPrismaClient,
  options?: CreatePersistedStrategyOptions,
) {
  const definition = loadStrategyFixture(options?.fixtureName ?? 'algo-price-hedge')
  const walletOwnerRepository = createWalletOwnerRepository(prisma)
  const strategyRepository = createStrategyRepository(prisma)
  const owner = await walletOwnerRepository.findOrCreateByAddress(options?.walletAddress ?? TEST_WALLET_ADDRESS)
  const definitionInput = buildPersistedStrategyInput(definition)

  return strategyRepository.create({
    ownerId: owner.id,
    status: options?.status ?? 'active',
    definition: definitionInput.definition,
    canonicalJson: definitionInput.canonicalJson,
    strategyHash: definitionInput.strategyHash,
  })
}

export async function createPersistedExecutionProposal(
  prisma: ApiPrismaClient,
  options?: CreatePersistedExecutionProposalOptions,
) {
  const strategy = await createPersistedStrategy(prisma, {
    fixtureName: options?.fixtureName ?? 'algo-price-hedge',
    ...(options?.walletAddress ? { walletAddress: options.walletAddress } : {}),
  })
  const currentVersion = strategy.currentVersion

  if (!currentVersion) {
    throw new Error(`Strategy ${strategy.id} is missing currentVersion in test setup`)
  }

  const definition = loadStrategyFixture(options?.fixtureName ?? 'algo-price-hedge')
  const action = definition.branches.ifTrue
  const observedAt = new Date().toISOString()

  return prisma.executionProposal.create({
    data: {
      strategyId: strategy.id,
      strategyVersionId: currentVersion.id,
      strategyHash: currentVersion.strategyHash,
      branchTaken: 'ifTrue',
      status: options?.status ?? 'pending',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      reason: 'Trigger threshold satisfied during keeper evaluation',
      idempotencyKey: `proposal-${randomUUID()}`,
      triggerSnapshot: {
        metricId: definition.trigger.metricId,
        operator: definition.trigger.operator,
        threshold: definition.trigger.threshold,
        observedValue: definition.trigger.threshold,
        observedAt,
      } satisfies Prisma.InputJsonValue,
      actionJson: [action] satisfies Prisma.InputJsonValue,
      guardrailsJson: definition.guardrails satisfies Prisma.InputJsonValue,
      preflightJson: {
        evaluatedAt: observedAt,
        assetSnapshot: {
          assetId: definition.sourceAssetId,
          availableBalance: '500',
          positionSize: '500',
          observedAt,
        },
        protocolState: {
          protocolId: action.protocolId,
          status: 'ready',
          checkedAt: observedAt,
        },
        quote: {
          protocolId: action.protocolId,
          sourceAssetId: definition.sourceAssetId,
          targetAssetId: action.targetAssetId,
          quotedAt: observedAt,
        },
        checks: [
          {
            code: 'metric_freshness',
            status: 'pass',
            message: 'Metric observation is fresh enough to evaluate',
          },
          {
            code: 'cooldown',
            status: 'pass',
            message: 'No recent proposal blocks this strategy',
          },
          {
            code: 'min_balance',
            status: 'pass',
            message: 'Available balance satisfies the minimum guardrail',
            actualValue: '500',
            expectedValue: definition.guardrails.minBalance,
          },
          {
            code: 'max_position_size',
            status: 'pass',
            message: 'Position size is within the configured limit',
            actualValue: '500',
            expectedValue: definition.guardrails.maxPositionSize,
          },
          {
            code: 'protocol_state',
            status: 'pass',
            message: 'Protocol is ready for assisted execution',
          },
          {
            code: 'quote_freshness',
            status: action.type === 'swap' ? 'pass' : 'not_applicable',
            message:
              action.type === 'swap'
                ? 'Swap quote is fresh enough for proposal creation'
                : 'Quote freshness is not required for this action type',
          },
        ],
      } satisfies Prisma.InputJsonValue,
      quoteSnapshot: {
        create: {
          protocolId: action.protocolId,
          sourceAssetId: definition.sourceAssetId,
          targetAssetId: action.targetAssetId,
          quotePayload: {
            amountOut: '99.1',
            priceImpactBps: 12,
          } satisfies Prisma.InputJsonValue,
        },
      },
      attempts: {
        create: [
          {
            status: 'pending',
            transactionIds: [],
          },
          {
            status: 'failed',
            submittedAt: new Date(),
            completedAt: new Date(),
            transactionIds: ['SIMULATED-TXN-ID'],
            errorCode: 'SIMULATION_REJECTED',
            errorMessage: 'Dry run rejected by test harness',
          },
        ],
      },
    },
  })
}
