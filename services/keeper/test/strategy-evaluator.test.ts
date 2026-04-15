import { describe, expect, it } from 'vitest'

import { buildExecutionProposalDraft, selectStrategyBranch } from '../src/evaluator/strategy-evaluator.js'
import {
  createActiveStrategyRecord,
  createAssetSnapshot,
  createMetricForTrigger,
  createProtocolState,
  createQuoteForAction,
} from './support/fixtures.js'

function getSelectedDecision() {
  const strategy = createActiveStrategyRecord({
    fixtureName: 'algo-price-hedge',
  })
  const branchSelection = selectStrategyBranch({
    evaluatedAt: '2026-04-15T02:02:00.000Z',
    maxMetricAgeSeconds: 300,
    metricObservation: createMetricForTrigger({
      metricId: 'price',
      observedAt: '2026-04-15T02:00:00.000Z',
      value: '0.16',
    }),
    strategy,
  })

  if (branchSelection.kind !== 'selected') {
    throw new Error('Expected branch selection to succeed in test fixture')
  }

  return {
    strategy,
    decision: branchSelection.decision,
  }
}

describe('strategy evaluator', () => {
  it('selects the ifTrue branch when the trigger matches', () => {
    const strategy = createActiveStrategyRecord({
      fixtureName: 'algo-price-hedge',
    })
    const result = selectStrategyBranch({
      evaluatedAt: '2026-04-15T02:02:00.000Z',
      maxMetricAgeSeconds: 300,
      metricObservation: createMetricForTrigger({
        metricId: 'price',
        observedAt: '2026-04-15T02:00:00.000Z',
        value: '0.16',
      }),
      strategy,
    })

    expect(result.kind).toBe('selected')
    if (result.kind !== 'selected') {
      return
    }

    expect(result.decision.branchTaken).toBe('ifTrue')
    expect(result.decision.action.type).toBe('swap')
    expect(result.decision.triggerSnapshot).toMatchObject({
      metricId: 'price',
      observedAt: '2026-04-15T02:00:00.000Z',
      observedValue: '0.16',
      operator: 'lt',
      threshold: '0.18',
    })
  })

  it('skips evaluation when metric data is missing', () => {
    const strategy = createActiveStrategyRecord({
      fixtureName: 'algo-price-hedge',
    })
    const result = selectStrategyBranch({
      evaluatedAt: '2026-04-15T02:02:00.000Z',
      maxMetricAgeSeconds: 300,
      strategy,
    })

    expect(result).toMatchObject({
      kind: 'skip',
      reason: 'metric_missing',
    })
  })

  it('skips evaluation when metric data is stale', () => {
    const strategy = createActiveStrategyRecord({
      fixtureName: 'algo-price-hedge',
    })
    const result = selectStrategyBranch({
      evaluatedAt: '2026-04-15T02:10:00.000Z',
      maxMetricAgeSeconds: 300,
      metricObservation: createMetricForTrigger({
        metricId: 'price',
        observedAt: '2026-04-15T02:00:00.000Z',
        value: '0.16',
      }),
      strategy,
    })

    expect(result).toMatchObject({
      kind: 'skip',
      reason: 'metric_stale',
    })
  })

  it('creates a proposal draft with guardrail checks and quote data', () => {
    const { decision, strategy } = getSelectedDecision()
    const result = buildExecutionProposalDraft({
      assetSnapshot: createAssetSnapshot(),
      decision,
      evaluatedAt: '2026-04-15T02:02:00.000Z',
      maxQuoteAgeSeconds: 120,
      proposalTtlSeconds: 900,
      protocolState: createProtocolState(),
      quote: createQuoteForAction({
        protocolId: 'tinyman',
        quotedAt: '2026-04-15T02:01:30.000Z',
        sourceAssetId: 'algo',
        targetAssetId: 'usdc',
      }),
      strategy,
    })

    expect(result.kind).toBe('proposal')
    if (result.kind !== 'proposal') {
      return
    }

    expect(result.proposal).toMatchObject({
      branchTaken: 'ifTrue',
      status: 'pending_approval',
      strategyId: strategy.id,
      strategyVersionId: strategy.currentVersionId,
      strategyVersion: '1.0.0',
    })
    expect(result.proposal.intendedActions).toHaveLength(1)
    expect(result.proposal.intendedActions[0]).toMatchObject({
      type: 'swap',
      protocolId: 'tinyman',
      targetAssetId: 'usdc',
    })
    expect(result.proposal.preflight.checks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'metric_freshness', status: 'pass' }),
        expect.objectContaining({ code: 'cooldown', status: 'pass' }),
        expect.objectContaining({ code: 'quote_freshness', status: 'pass' }),
      ]),
    )
  })

  it('skips proposal creation when cooldown is active', () => {
    const { decision, strategy } = getSelectedDecision()
    const result = buildExecutionProposalDraft({
      assetSnapshot: createAssetSnapshot(),
      decision,
      evaluatedAt: '2026-04-15T02:02:00.000Z',
      lastProposalAt: '2026-04-15T01:55:00.000Z',
      maxQuoteAgeSeconds: 120,
      proposalTtlSeconds: 900,
      protocolState: createProtocolState(),
      quote: createQuoteForAction({
        protocolId: 'tinyman',
        quotedAt: '2026-04-15T02:01:30.000Z',
        sourceAssetId: 'algo',
        targetAssetId: 'usdc',
      }),
      strategy,
    })

    expect(result).toMatchObject({
      kind: 'skip',
      reason: 'cooldown_active',
    })
  })

  it('skips proposal creation when the swap quote is stale', () => {
    const { decision, strategy } = getSelectedDecision()
    const result = buildExecutionProposalDraft({
      assetSnapshot: createAssetSnapshot(),
      decision,
      evaluatedAt: '2026-04-15T02:05:00.000Z',
      maxQuoteAgeSeconds: 120,
      proposalTtlSeconds: 900,
      protocolState: createProtocolState(),
      quote: createQuoteForAction({
        protocolId: 'tinyman',
        quotedAt: '2026-04-15T02:00:00.000Z',
        sourceAssetId: 'algo',
        targetAssetId: 'usdc',
      }),
      strategy,
    })

    expect(result).toMatchObject({
      kind: 'skip',
      reason: 'quote_stale',
    })
  })

  it('skips proposal creation when the protocol state is invalid', () => {
    const { decision, strategy } = getSelectedDecision()
    const result = buildExecutionProposalDraft({
      assetSnapshot: createAssetSnapshot(),
      decision,
      evaluatedAt: '2026-04-15T02:02:00.000Z',
      maxQuoteAgeSeconds: 120,
      proposalTtlSeconds: 900,
      protocolState: createProtocolState({
        detail: 'pool maintenance',
        protocolId: 'tinyman',
        status: 'invalid',
      }),
      quote: createQuoteForAction({
        protocolId: 'tinyman',
        quotedAt: '2026-04-15T02:01:30.000Z',
        sourceAssetId: 'algo',
        targetAssetId: 'usdc',
      }),
      strategy,
    })

    expect(result).toMatchObject({
      kind: 'skip',
      reason: 'protocol_not_ready',
    })
  })

  it('skips proposal creation when portfolio state is missing', () => {
    const { decision, strategy } = getSelectedDecision()
    const result = buildExecutionProposalDraft({
      decision,
      evaluatedAt: '2026-04-15T02:02:00.000Z',
      maxQuoteAgeSeconds: 120,
      proposalTtlSeconds: 900,
      protocolState: createProtocolState(),
      quote: createQuoteForAction({
        protocolId: 'tinyman',
        quotedAt: '2026-04-15T02:01:30.000Z',
        sourceAssetId: 'algo',
        targetAssetId: 'usdc',
      }),
      strategy,
    })

    expect(result).toMatchObject({
      kind: 'skip',
      reason: 'portfolio_state_missing',
    })
  })
})
