import { describe, expect, it } from 'vitest'

import {
  StrategyVaultAccountReferenceSchema,
  VaultAutomationPolicySchema,
  VaultAutomationPreflightResultSchema,
} from '../src/index.js'

const vaultAddress = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ'

describe('vault automation design schemas', () => {
  it('models dedicated vault accounts without enabling unattended execution', () => {
    const vault = StrategyVaultAccountReferenceSchema.parse({
      id: 'vault-1',
      strategyId: 'strategy-1',
      vaultAddress,
      network: 'testnet',
      createdAt: '2026-04-15T10:00:00.000Z',
      enabled: false,
    })

    expect(vault.enabled).toBe(false)
    expect(vault.vaultAddress).toBe(vaultAddress)
  })

  it('requires human approval in all automation policy shapes', () => {
    expect(() =>
      VaultAutomationPolicySchema.parse({
        mode: 'dry_run',
        strategyId: 'strategy-1',
        vaultAccountId: 'vault-1',
        allowedProtocolIds: ['tinyman'],
        allowedAssetIds: ['algo', 'usdc'],
        guardrails: {
          maxSlippageBps: 100,
          cooldownSeconds: 3600,
          minBalance: '10',
          maxPositionSize: '1000',
        },
        requiresHumanApproval: false,
      }),
    ).toThrow()
  })

  it('captures blocked preflight status for disabled unattended automation', () => {
    const result = VaultAutomationPreflightResultSchema.parse({
      status: 'blocked',
      evaluatedAt: '2026-04-15T10:00:00.000Z',
      reason: 'Unattended automation is disabled in Phase 9',
      checks: [
        {
          code: 'protocol_state',
          status: 'not_applicable',
          message: 'No protocol call is attempted while automation is disabled',
        },
      ],
    })

    expect(result.status).toBe('blocked')
  })
})
