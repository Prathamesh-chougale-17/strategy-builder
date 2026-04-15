import { describe, expect, it } from 'vitest'

import { createExecutionProposalIdempotencyKey } from '../src/evaluator/idempotency.js'
import { buildExecutionProposalDraft, selectStrategyBranch } from '../src/evaluator/strategy-evaluator.js'
import {
  createActiveStrategyRecord,
  createAssetSnapshot,
  createMetricForTrigger,
  createProtocolState,
  createQuoteForAction,
} from './support/fixtures.js'

function createProposalDraft(observedValue: string, branchMetricObservedAt = '2026-04-15T02:00:00.000Z') {
  const strategy = createActiveStrategyRecord({
    fixtureName: 'algo-price-hedge',
  })
  const branchSelection = selectStrategyBranch({
    evaluatedAt: '2026-04-15T02:02:00.000Z',
    maxMetricAgeSeconds: 300,
    metricObservation: createMetricForTrigger({
      metricId: 'price',
      observedAt: branchMetricObservedAt,
      value: observedValue,
    }),
    strategy,
  })

  if (branchSelection.kind !== 'selected') {
    throw new Error('Expected selected branch for idempotency test')
  }

  const proposalResult = buildExecutionProposalDraft({
    assetSnapshot: createAssetSnapshot(),
    decision: branchSelection.decision,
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

  if (proposalResult.kind !== 'proposal') {
    throw new Error('Expected proposal draft for idempotency test')
  }

  return proposalResult.proposal
}

describe('execution proposal idempotency', () => {
  it('creates the same idempotency key for the same proposal inputs', () => {
    const left = createProposalDraft('0.16')
    const right = createProposalDraft('0.16')

    expect(createExecutionProposalIdempotencyKey(left)).toBe(createExecutionProposalIdempotencyKey(right))
  })

  it('changes the idempotency key when the triggering metric changes', () => {
    const left = createProposalDraft('0.16')
    const right = createProposalDraft('0.14')

    expect(createExecutionProposalIdempotencyKey(left)).not.toBe(createExecutionProposalIdempotencyKey(right))
  })
})
