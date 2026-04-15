import { describe, expect, it } from 'vitest'

import { CURRENT_STRATEGY_DSL_VERSION, isStrategyDslVersionSupported, validateStrategyDsl } from '../src/index.js'

describe('strategy-dsl version handling', () => {
  it('accepts backwards-compatible aliases', () => {
    expect(isStrategyDslVersionSupported('1')).toBe(true)
    expect(isStrategyDslVersionSupported('1.0')).toBe(true)
    expect(isStrategyDslVersionSupported(CURRENT_STRATEGY_DSL_VERSION)).toBe(true)
  })

  it('rejects unsupported future versions', () => {
    const result = validateStrategyDsl({
      version: '2.0.0',
      name: 'Future version',
      sourceAssetId: 'algo',
      trigger: {
        metricId: 'price',
        operator: 'gt',
        threshold: '1',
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
        cooldownSeconds: 60,
        minBalance: '1',
        maxPositionSize: '10',
      },
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.errors.some((issue) => issue.path === 'version')).toBe(true)
    }
  })
})
