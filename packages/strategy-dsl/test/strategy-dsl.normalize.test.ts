import { describe, expect, it } from 'vitest'

import { canonicalizeStrategyDslJson, createStrategyHashInput, normalizeStrategyDsl } from '../src/index.js'

const semanticallyEquivalentA = {
  version: '1',
  name: 'Risk off to USDC',
  sourceAssetId: 'ALGO',
  trigger: {
    metricId: 'PRICE',
    operator: '<',
    threshold: '0.1800',
  },
  branches: {
    ifTrue: {
      type: 'SWAP',
      protocolId: 'TINYMAN',
      targetAssetId: 'USDC',
    },
    ifFalse: {
      type: 'LEND',
      protocolId: 'FOLKS-FINANCE',
      targetAssetId: 'ALGO',
    },
  },
  guardrails: {
    maxSlippageBps: '100',
    cooldownSeconds: '3600',
    minBalance: '10.0',
    maxPositionSize: '1000',
  },
}

const semanticallyEquivalentB = {
  guardrails: {
    cooldownSeconds: 3600,
    maxPositionSize: '1000.000',
    maxSlippageBps: 100,
    minBalance: '010',
  },
  branches: {
    ifFalse: {
      protocolId: 'folks-finance',
      targetAssetId: 'algo',
      type: 'lend',
    },
    ifTrue: {
      targetAssetId: 'usdc',
      type: 'swap',
      protocolId: 'tinyman',
    },
  },
  name: 'Risk off to USDC',
  sourceAssetId: 'algo',
  trigger: {
    operator: 'lt',
    threshold: 0.18,
    metricId: 'price',
  },
  version: '1.0.0',
}

describe('strategy-dsl normalization', () => {
  it('produces the same canonical JSON for semantically equivalent inputs', () => {
    expect(canonicalizeStrategyDslJson(semanticallyEquivalentA)).toBe(canonicalizeStrategyDslJson(semanticallyEquivalentB))
  })

  it('omits display metadata from the strategy hash input', () => {
    const normalized = normalizeStrategyDsl({
      ...semanticallyEquivalentA,
      description: 'Review only metadata',
    })

    expect(createStrategyHashInput(normalized)).toEqual({
      version: '1.0.0',
      sourceAssetId: 'algo',
      trigger: normalized.trigger,
      branches: normalized.branches,
      guardrails: normalized.guardrails,
    })
  })
})
