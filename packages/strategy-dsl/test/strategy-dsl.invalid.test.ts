import { describe, expect, it } from 'vitest'

import { validateStrategyDsl } from '../src/index.js'

describe('strategy-dsl invalid payloads', () => {
  it('rejects unsupported action types', () => {
    const result = validateStrategyDsl({
      version: '1.0.0',
      name: 'Unsupported bridge action',
      sourceAssetId: 'algo',
      trigger: {
        metricId: 'price',
        operator: 'gt',
        threshold: '0.2',
      },
      branches: {
        ifTrue: {
          type: 'bridge',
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

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.errors.some((issue) => issue.path === 'branches.ifTrue.type')).toBe(true)
    }
  })

  it('rejects swap actions that keep the same target asset', () => {
    const result = validateStrategyDsl({
      version: '1.0.0',
      name: 'No-op swap',
      sourceAssetId: 'algo',
      trigger: {
        metricId: 'price',
        operator: 'gt',
        threshold: '0.2',
      },
      branches: {
        ifTrue: {
          type: 'swap',
          protocolId: 'tinyman',
          targetAssetId: 'algo',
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

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.errors.some((issue) => issue.path === 'branches.ifTrue.targetAssetId')).toBe(true)
    }
  })

  it('rejects identical if/else branches', () => {
    const result = validateStrategyDsl({
      version: '1.0.0',
      name: 'Duplicate branches',
      sourceAssetId: 'usdc',
      trigger: {
        metricId: 'supply_apy',
        operator: 'lt',
        threshold: '0.05',
      },
      branches: {
        ifTrue: {
          type: 'lend',
          protocolId: 'folks-finance',
          targetAssetId: 'usdc',
        },
        ifFalse: {
          type: 'lend',
          protocolId: 'folks-finance',
          targetAssetId: 'usdc',
        },
      },
      guardrails: {
        maxSlippageBps: 50,
        cooldownSeconds: 1800,
        minBalance: '25',
        maxPositionSize: '250',
      },
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.errors.some((issue) => issue.path === 'branches')).toBe(true)
    }
  })
})
