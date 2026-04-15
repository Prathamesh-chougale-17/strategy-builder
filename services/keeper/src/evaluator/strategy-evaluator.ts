import {
  compareCanonicalDecimalStrings,
  type BranchTaken,
  type ExecutionPreflight,
  type GuardrailCheck,
} from '@strategy-builder/shared-domain'

import type {
  BranchSelectionOptions,
  BranchSelectionResult,
  ProposalDraftOptions,
  ProposalDraftResult,
} from './types.js'

function isOlderThanWindow(observedAt: string, evaluatedAt: string, maxAgeSeconds: number): boolean {
  const observedAtMs = Date.parse(observedAt)
  const evaluatedAtMs = Date.parse(evaluatedAt)

  if (Number.isNaN(observedAtMs) || Number.isNaN(evaluatedAtMs)) {
    return true
  }

  return evaluatedAtMs - observedAtMs > maxAgeSeconds * 1000
}

function evaluateTrigger(operator: 'gt' | 'gte' | 'lt' | 'lte', observedValue: string, threshold: string): boolean {
  const comparison = compareCanonicalDecimalStrings(observedValue, threshold)

  switch (operator) {
    case 'gt':
      return comparison > 0
    case 'gte':
      return comparison >= 0
    case 'lt':
      return comparison < 0
    case 'lte':
      return comparison <= 0
  }
}

function buildCheck(
  code: GuardrailCheck['code'],
  status: GuardrailCheck['status'],
  message: string,
  details?: Partial<Pick<GuardrailCheck, 'actualValue' | 'expectedValue'>>,
): GuardrailCheck {
  return {
    code,
    status,
    message,
    ...(details?.actualValue ? { actualValue: details.actualValue } : {}),
    ...(details?.expectedValue ? { expectedValue: details.expectedValue } : {}),
  }
}

function summarizeCheckStatuses(checks: GuardrailCheck[]) {
  return checks.map((check) => ({
    code: check.code,
    status: check.status,
  }))
}

function resolveSkipReason(checks: GuardrailCheck[], actionType: 'swap' | 'lend' | 'withdraw') {
  const failedCheckCodes = new Set(checks.filter((check) => check.status === 'fail').map((check) => check.code))

  if (failedCheckCodes.has('cooldown')) {
    return 'cooldown_active' as const
  }

  if (failedCheckCodes.has('min_balance') && failedCheckCodes.has('max_position_size')) {
    return 'portfolio_state_missing' as const
  }

  if (failedCheckCodes.has('min_balance')) {
    return 'min_balance_not_met' as const
  }

  if (failedCheckCodes.has('max_position_size')) {
    return 'position_limit_exceeded' as const
  }

  if (failedCheckCodes.has('protocol_state')) {
    return 'protocol_not_ready' as const
  }

  if (actionType === 'swap' && failedCheckCodes.has('quote_freshness')) {
    const quoteCheck = checks.find((check) => check.code === 'quote_freshness')
    return quoteCheck?.message.includes('missing') ? ('quote_missing' as const) : ('quote_stale' as const)
  }

  return undefined
}

function buildPreflight(options: ProposalDraftOptions): {
  checks: GuardrailCheck[]
  preflight: ExecutionPreflight
} {
  const checks: GuardrailCheck[] = [
    buildCheck('metric_freshness', 'pass', 'Metric observation is fresh enough to evaluate'),
  ]

  const lastProposalAt = options.lastProposalAt ? Date.parse(options.lastProposalAt) : undefined
  const evaluatedAt = Date.parse(options.evaluatedAt)
  const cooldownDeadline =
    lastProposalAt !== undefined ? lastProposalAt + options.strategy.definition.guardrails.cooldownSeconds * 1000 : undefined

  if (cooldownDeadline !== undefined && evaluatedAt < cooldownDeadline) {
    checks.push(
      buildCheck(
        'cooldown',
        'fail',
        'Cooldown is still active for this strategy',
        {
          actualValue: options.lastProposalAt,
          expectedValue: new Date(cooldownDeadline).toISOString(),
        },
      ),
    )
  } else {
    checks.push(buildCheck('cooldown', 'pass', 'No recent proposal blocks this strategy'))
  }

  if (!options.assetSnapshot) {
    checks.push(buildCheck('min_balance', 'fail', 'Asset snapshot is missing, so minBalance cannot be evaluated'))
    checks.push(
      buildCheck('max_position_size', 'fail', 'Asset snapshot is missing, so maxPositionSize cannot be evaluated'),
    )
  } else {
    const minBalanceComparison = compareCanonicalDecimalStrings(
      options.assetSnapshot.availableBalance,
      options.strategy.definition.guardrails.minBalance,
    )
    checks.push(
      buildCheck(
        'min_balance',
        minBalanceComparison >= 0 ? 'pass' : 'fail',
        minBalanceComparison >= 0
          ? 'Available balance satisfies the minimum guardrail'
          : 'Available balance is below the configured minimum guardrail',
        {
          actualValue: options.assetSnapshot.availableBalance,
          expectedValue: options.strategy.definition.guardrails.minBalance,
        },
      ),
    )

    const positionSizeComparison = compareCanonicalDecimalStrings(
      options.assetSnapshot.positionSize,
      options.strategy.definition.guardrails.maxPositionSize,
    )
    checks.push(
      buildCheck(
        'max_position_size',
        positionSizeComparison <= 0 ? 'pass' : 'fail',
        positionSizeComparison <= 0
          ? 'Position size is within the configured limit'
          : 'Position size exceeds the configured maximum',
        {
          actualValue: options.assetSnapshot.positionSize,
          expectedValue: options.strategy.definition.guardrails.maxPositionSize,
        },
      ),
    )
  }

  if (!options.protocolState) {
    checks.push(buildCheck('protocol_state', 'fail', 'Protocol state is missing for the selected action'))
  } else if (options.protocolState.status !== 'ready') {
    checks.push(
      buildCheck(
        'protocol_state',
        'fail',
        options.protocolState.detail
          ? `Protocol is not ready: ${options.protocolState.detail}`
          : 'Protocol is not ready for assisted execution',
      ),
    )
  } else {
    checks.push(buildCheck('protocol_state', 'pass', 'Protocol is ready for assisted execution'))
  }

  if (options.decision.action.type !== 'swap') {
    checks.push(
      buildCheck('quote_freshness', 'not_applicable', 'Quote freshness is not required for this action type'),
    )
  } else if (!options.quote) {
    checks.push(buildCheck('quote_freshness', 'fail', 'Swap quote is missing for the selected action'))
  } else if (isOlderThanWindow(options.quote.quotedAt, options.evaluatedAt, options.maxQuoteAgeSeconds)) {
    checks.push(
      buildCheck(
        'quote_freshness',
        'fail',
        'Swap quote is stale and cannot be used to create a proposal',
        {
          actualValue: options.quote.quotedAt,
          expectedValue: `${options.maxQuoteAgeSeconds}s`,
        },
      ),
    )
  } else {
    checks.push(buildCheck('quote_freshness', 'pass', 'Swap quote is fresh enough for proposal creation'))
  }

  return {
    checks,
    preflight: {
      evaluatedAt: options.evaluatedAt,
      ...(options.assetSnapshot ? { assetSnapshot: options.assetSnapshot } : {}),
      ...(options.protocolState ? { protocolState: options.protocolState } : {}),
      ...(options.quote
        ? {
            quote: {
              protocolId: options.quote.protocolId,
              sourceAssetId: options.quote.sourceAssetId,
              targetAssetId: options.quote.targetAssetId,
              quotedAt: options.quote.quotedAt,
            },
          }
        : {}),
      checks,
    },
  }
}

export function selectStrategyBranch(options: BranchSelectionOptions): BranchSelectionResult {
  const { strategy, metricObservation } = options

  if (!metricObservation) {
    return {
      kind: 'skip',
      reason: 'metric_missing',
      log: {
        metricId: strategy.definition.trigger.metricId,
        reason: 'Skipping strategy because market data is missing',
        skipReason: 'metric_missing',
        strategyId: strategy.id,
        strategyVersionId: strategy.currentVersionId,
      },
    }
  }

  if (isOlderThanWindow(metricObservation.observedAt, options.evaluatedAt, options.maxMetricAgeSeconds)) {
    return {
      kind: 'skip',
      reason: 'metric_stale',
      log: {
        metricId: metricObservation.metricId,
        observedValue: metricObservation.value,
        reason: 'Skipping strategy because the metric observation is stale',
        skipReason: 'metric_stale',
        strategyId: strategy.id,
        strategyVersionId: strategy.currentVersionId,
      },
    }
  }

  const triggerMatched = evaluateTrigger(
    strategy.definition.trigger.operator,
    metricObservation.value,
    strategy.definition.trigger.threshold,
  )
  const branchTaken: BranchTaken = triggerMatched ? 'ifTrue' : 'ifFalse'
  const action = strategy.definition.branches[branchTaken]
  const reason = triggerMatched
    ? `Trigger matched for ${metricObservation.metricId}; selecting ${branchTaken}`
    : `Trigger did not match for ${metricObservation.metricId}; selecting ${branchTaken}`
  const decision = {
    action,
    branchTaken,
    metricObservation,
    reason,
    triggerSnapshot: {
      metricId: metricObservation.metricId,
      operator: strategy.definition.trigger.operator,
      threshold: strategy.definition.trigger.threshold,
      observedValue: metricObservation.value,
      observedAt: metricObservation.observedAt,
    },
  }

  return {
    kind: 'selected',
    decision,
    log: {
      branchTaken,
      metricId: metricObservation.metricId,
      observedValue: metricObservation.value,
      reason,
      strategyId: strategy.id,
      strategyVersionId: strategy.currentVersionId,
    },
  }
}

export function buildExecutionProposalDraft(options: ProposalDraftOptions): ProposalDraftResult {
  const { checks, preflight } = buildPreflight(options)
  const skipReason = resolveSkipReason(checks, options.decision.action.type)

  if (skipReason) {
    return {
      kind: 'skip',
      reason: skipReason,
      log: {
        branchTaken: options.decision.branchTaken,
        metricId: options.decision.metricObservation.metricId,
        observedValue: options.decision.metricObservation.value,
        preflightStatuses: summarizeCheckStatuses(checks),
        reason: 'Skipping proposal creation because one or more preflight checks failed',
        skipReason,
        strategyId: options.strategy.id,
        strategyVersionId: options.strategy.currentVersionId,
      },
    }
  }

  return {
    kind: 'proposal',
    proposal: {
      strategyId: options.strategy.id,
      strategyVersionId: options.strategy.currentVersionId,
      strategyVersion: options.strategy.definition.version,
      strategyHash: options.strategy.strategyHash,
      branchTaken: options.decision.branchTaken,
      status: 'pending_approval',
      proposedAt: options.evaluatedAt,
      expiresAt: new Date(Date.parse(options.evaluatedAt) + options.proposalTtlSeconds * 1000).toISOString(),
      reason: options.decision.reason,
      triggerSnapshot: options.decision.triggerSnapshot,
      intendedActions: [options.decision.action],
      guardrails: options.strategy.definition.guardrails,
      preflight,
      ...(options.quote ? { quoteSnapshot: options.quote } : {}),
    },
    log: {
      branchTaken: options.decision.branchTaken,
      metricId: options.decision.metricObservation.metricId,
      observedValue: options.decision.metricObservation.value,
      preflightStatuses: summarizeCheckStatuses(checks),
      reason: options.decision.reason,
      strategyId: options.strategy.id,
      strategyVersionId: options.strategy.currentVersionId,
    },
  }
}
