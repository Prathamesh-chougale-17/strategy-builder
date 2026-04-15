import type { AppLogger } from '@strategy-builder/logger'
import type { SupportedAssetId, SupportedProtocolId } from '@strategy-builder/shared-domain'

import type { KeeperDatabaseClient } from '../adapters/database.js'
import type { StrategyInputProvider } from '../inputs/types.js'
import { createStrategyInputLookup } from '../inputs/types.js'
import { createExecutionProposalIdempotencyKey } from '../evaluator/idempotency.js'
import { buildExecutionProposalDraft, selectStrategyBranch } from '../evaluator/strategy-evaluator.js'
import type { EvaluationDecisionLog } from '../evaluator/types.js'
import type { KeeperExecutionProposalRepository } from '../repositories/execution-proposal-repository.js'
import type { StrategyLoaderRepository } from '../repositories/strategy-loader.js'

export interface StrategyEvaluationRunSummary {
  activeStrategies: number
  dryRunProposals: number
  duplicateProposals: number
  failedStrategies: number
  proposalsCreated: number
  runCount: number
  skippedStrategies: number
}

export interface StrategyEvaluationJob {
  getRunCount(): number
  runOnce(): Promise<StrategyEvaluationRunSummary>
}

export interface StrategyEvaluationJobOptions {
  database: KeeperDatabaseClient
  dryRun: boolean
  heartbeatLogEvery: number
  inputProvider: StrategyInputProvider
  logger: AppLogger
  maxMetricAgeSeconds: number
  maxQuoteAgeSeconds: number
  proposalRepository: KeeperExecutionProposalRepository
  proposalTtlSeconds: number
  strategyLoader: StrategyLoaderRepository
}

function logDecision(logger: AppLogger, decision: EvaluationDecisionLog): void {
  logger.info(
    {
      branchTaken: decision.branchTaken,
      idempotencyKey: decision.idempotencyKey,
      metricId: decision.metricId,
      observedValue: decision.observedValue,
      preflightStatuses: decision.preflightStatuses,
      proposalStatus: decision.proposalStatus,
      reason: decision.reason,
      skipReason: decision.skipReason,
      strategyId: decision.strategyId,
      strategyVersionId: decision.strategyVersionId,
    },
    'Keeper evaluated strategy',
  )
}

export function createStrategyEvaluationJob(options: StrategyEvaluationJobOptions): StrategyEvaluationJob {
  let runCount = 0

  return {
    getRunCount() {
      return runCount
    },
    async runOnce(): Promise<StrategyEvaluationRunSummary> {
      runCount += 1

      const readiness = await options.database.checkReadiness()
      if (readiness.status === 'down') {
        options.logger.warn(
          {
            runCount,
            readiness,
          },
          'Skipping keeper evaluation run because the database is not ready',
        )

        return {
          activeStrategies: 0,
          dryRunProposals: 0,
          duplicateProposals: 0,
          failedStrategies: 0,
          proposalsCreated: 0,
          runCount,
          skippedStrategies: 0,
        }
      }

      const [activeStrategies, inputBundle] = await Promise.all([
        options.strategyLoader.listActiveStrategies(),
        options.inputProvider.loadInputs(),
      ])
      const inputs = createStrategyInputLookup(inputBundle)
      const summary: StrategyEvaluationRunSummary = {
        activeStrategies: activeStrategies.length,
        dryRunProposals: 0,
        duplicateProposals: 0,
        failedStrategies: 0,
        proposalsCreated: 0,
        runCount,
        skippedStrategies: 0,
      }

      for (const strategy of activeStrategies) {
        try {
          const evaluatedAt = new Date().toISOString()
          const metricObservation = inputs.getMetric(strategy.definition.trigger.metricId)
          const branchSelection = selectStrategyBranch({
            evaluatedAt,
            maxMetricAgeSeconds: options.maxMetricAgeSeconds,
            strategy,
            ...(metricObservation ? { metricObservation } : {}),
          })

          if (branchSelection.kind === 'skip') {
            summary.skippedStrategies += 1
            logDecision(options.logger, branchSelection.log)
            continue
          }

          const selectedAction = branchSelection.decision.action
          const sourceAssetId = strategy.definition.sourceAssetId as SupportedAssetId
          const protocolId = selectedAction.protocolId as SupportedProtocolId
          const targetAssetId = selectedAction.targetAssetId as SupportedAssetId
          const assetSnapshot = inputs.getAsset(sourceAssetId)
          const protocolState = inputs.getProtocol(protocolId)
          const quote =
            selectedAction.type === 'swap'
              ? inputs.getQuote({
                  protocolId,
                  sourceAssetId,
                  targetAssetId,
                })
              : undefined
          const proposalDraftResult = buildExecutionProposalDraft({
            decision: branchSelection.decision,
            evaluatedAt,
            maxQuoteAgeSeconds: options.maxQuoteAgeSeconds,
            strategy,
            proposalTtlSeconds: options.proposalTtlSeconds,
            ...(assetSnapshot ? { assetSnapshot } : {}),
            ...(strategy.latestProposalAt ? { lastProposalAt: strategy.latestProposalAt } : {}),
            ...(protocolState ? { protocolState } : {}),
            ...(quote ? { quote } : {}),
          })

          if (proposalDraftResult.kind === 'skip') {
            summary.skippedStrategies += 1
            logDecision(options.logger, proposalDraftResult.log)
            continue
          }

          const idempotencyKey = createExecutionProposalIdempotencyKey(proposalDraftResult.proposal)

          if (options.dryRun) {
            summary.dryRunProposals += 1
            logDecision(options.logger, {
              ...proposalDraftResult.log,
              idempotencyKey,
              proposalStatus: 'dry_run',
            })
            continue
          }

          const persisted = await options.proposalRepository.createPendingProposal({
            ...proposalDraftResult.proposal,
            idempotencyKey,
          })

          if (persisted.kind === 'created') {
            summary.proposalsCreated += 1
          } else {
            summary.duplicateProposals += 1
          }

          logDecision(options.logger, {
            ...proposalDraftResult.log,
            idempotencyKey,
            proposalStatus: persisted.kind,
          })
        } catch (error) {
          summary.failedStrategies += 1
          options.logger.error(
            {
              error: error instanceof Error ? error.message : 'Unknown strategy evaluation error',
              runCount,
              strategyId: strategy.id,
              strategyVersionId: strategy.currentVersionId,
            },
            'Keeper strategy evaluation failed',
          )
        }
      }

      options.logger.debug(
        {
          runCount,
          summary,
        },
        'Keeper evaluation run completed',
      )

      if (runCount % options.heartbeatLogEvery === 0) {
        options.logger.info(
          {
            runCount,
            summary,
          },
          'Keeper heartbeat is healthy',
        )
      }

      return summary
    },
  }
}
