import { describe, expect, it } from 'vitest'

import { CURRENT_STRATEGY_DSL_VERSION, normalizeStrategyDsl, validateStrategyDsl } from '../src/index.js'

describe('strategy-dsl valid payloads', () => {
  it('accepts a valid constrained strategy payload', () => {
    const result = validateStrategyDsl({
      version: CURRENT_STRATEGY_DSL_VERSION,
      name: 'Risk off to USDC',
      sourceAssetId: 'algo',
      trigger: {
        metricId: 'price',
        operator: 'lt',
        threshold: '0.18',
      },
      branches: {
        ifTrue: {
          type: 'swap',
          protocolId: 'tinyman',
          targetAssetId: 'usdc',
        },
        ifFalse: {
          type: 'lend',
          protocolId: 'folks-finance',
          targetAssetId: 'algo',
        },
      },
      guardrails: {
        maxSlippageBps: 100,
        cooldownSeconds: 3600,
        minBalance: '10',
        maxPositionSize: '1000',
      },
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.version).toBe(CURRENT_STRATEGY_DSL_VERSION)
      expect(result.data.trigger.kind).toBe('metric_threshold')
    }
  })

  it('normalizes aliased operators and versions into canonical output', () => {
    const normalized = normalizeStrategyDsl({
      version: '1',
      name: '  Risk   off to   USDC  ',
      description: '  Move to safety  ',
      sourceAssetId: 'ALGO',
      trigger: {
        kind: 'metric-threshold',
        metricId: 'PRICE',
        operator: '<',
        threshold: '000.1800',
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
        maxSlippageBps: '0100',
        cooldownSeconds: '3600',
        minBalance: '00010.00',
        maxPositionSize: '1000.000',
      },
    })

    expect(normalized).toEqual({
      version: CURRENT_STRATEGY_DSL_VERSION,
      name: 'Risk off to USDC',
      description: 'Move to safety',
      sourceAssetId: 'algo',
      trigger: {
        kind: 'metric_threshold',
        metricId: 'price',
        operator: 'lt',
        threshold: '0.18',
      },
      branches: {
        ifTrue: {
          type: 'swap',
          protocolId: 'tinyman',
          targetAssetId: 'usdc',
        },
        ifFalse: {
          type: 'lend',
          protocolId: 'folks-finance',
          targetAssetId: 'algo',
        },
      },
      guardrails: {
        maxSlippageBps: 100,
        cooldownSeconds: 3600,
        minBalance: '10',
        maxPositionSize: '1000',
      },
    })
  })
})
