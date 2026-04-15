import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { StrategyDetailDto } from '../../api/schemas'
import { renderWithProviders } from '../../test/render'
import { StrategyDetailPage } from './StrategyDetailPage'

const mocks = vi.hoisted(() => ({
  pauseMutation: {
    isPending: false,
    mutateAsync: vi.fn(),
  },
  strategyQuery: {
    data: createStrategy(),
    isError: false,
    isLoading: false,
  },
  unpauseMutation: {
    isPending: false,
    mutateAsync: vi.fn(),
  },
}))

vi.mock('../../api/hooks', () => ({
  usePauseStrategy: () => mocks.pauseMutation,
  useStrategy: () => mocks.strategyQuery,
  useUnpauseStrategy: () => mocks.unpauseMutation,
}))

vi.mock('../../hooks/useAppWallet', () => ({
  useAppWallet: () => ({
    activeAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
    isConnected: true,
    providerName: 'Test Wallet',
  }),
}))

function createStrategy(): StrategyDetailDto {
  return {
    createdAt: '2026-04-15T10:00:00.000Z',
    currentDslVersion: '1.0.0',
    currentVersionId: 'version-1',
    currentVersionNumber: 1,
    definition: {
      branches: {
        ifFalse: {
          protocolId: 'folks-finance',
          targetAssetId: 'algo',
          type: 'lend',
        },
        ifTrue: {
          protocolId: 'tinyman',
          targetAssetId: 'usdc',
          type: 'swap',
        },
      },
      description: 'Swap to USDC when ALGO price breaks below the configured floor.',
      guardrails: {
        cooldownSeconds: 3600,
        maxPositionSize: '1000',
        maxSlippageBps: 100,
        minBalance: '10',
      },
      name: 'ALGO price hedge',
      sourceAssetId: 'algo',
      trigger: {
        kind: 'metric_threshold',
        metricId: 'price',
        operator: 'lt',
        threshold: '0.18',
      },
      version: '1.0.0',
    },
    description: 'Swap to USDC when ALGO price breaks below the configured floor.',
    id: 'strategy-1',
    name: 'ALGO price hedge',
    owner: {
      createdAt: '2026-04-15T10:00:00.000Z',
      displayName: 'Test operator',
      id: 'owner-1',
      walletAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
    },
    ownerId: 'owner-1',
    sourceAssetId: 'algo',
    status: 'active',
    strategyHash: 'strategy-hash-1',
    updatedAt: '2026-04-15T10:10:00.000Z',
    versions: [
      {
        createdAt: '2026-04-15T10:00:00.000Z',
        dslVersion: '1.0.0',
        id: 'version-1',
        strategyHash: 'strategy-hash-1',
        versionNumber: 1,
      },
    ],
  }
}

describe('StrategyDetailPage', () => {
  it('keeps compiled DSL tabs from becoming a nested horizontal scroll area', () => {
    renderWithProviders(<StrategyDetailPage />, {
      path: '/strategies/:strategyId',
      route: '/strategies/strategy-1',
    })

    const tabList = screen.getByRole('tablist')

    expect(tabList).toHaveClass('w-full')
    expect(tabList).not.toHaveClass('overflow-x-auto')
    expect(screen.getByRole('tab', { name: /compiled dsl/i })).toHaveClass('truncate')
    expect(screen.getByRole('tab', { name: /version history/i })).toHaveClass('truncate')
  })
})
