import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createTestQueryClient } from '../test/render'
import { apiClient } from './client'
import { useCreateStrategy, usePrepareExecutionProposal, useStrategies } from './hooks'
import { executionProposalQueryKeys, strategyQueryKeys } from './queryKeys'

vi.mock('./client', () => ({
  apiClient: {
    listStrategies: vi.fn(),
    getStrategy: vi.fn(),
    createStrategy: vi.fn(),
    updateStrategy: vi.fn(),
    pauseStrategy: vi.fn(),
    unpauseStrategy: vi.fn(),
    listExecutionProposals: vi.fn(),
    getExecutionProposal: vi.fn(),
    prepareExecutionProposal: vi.fn(),
    submitExecutionProposal: vi.fn(),
    cancelExecutionSignature: vi.fn(),
  },
}))

function createWrapper() {
  const queryClient = createTestQueryClient()

  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }

  return { queryClient, Wrapper }
}

describe('api hooks', () => {
  beforeEach(() => {
    vi.mocked(apiClient.listStrategies).mockReset()
    vi.mocked(apiClient.createStrategy).mockReset()
    vi.mocked(apiClient.prepareExecutionProposal).mockReset()
  })

  it('loads strategy lists through the centralized query hook', async () => {
    vi.mocked(apiClient.listStrategies).mockResolvedValue([
      {
        id: 'strategy-1',
        ownerId: 'owner-1',
        owner: {
          id: 'owner-1',
          walletAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
          displayName: 'Ops wallet',
          createdAt: '2026-04-15T10:00:00.000Z',
        },
        status: 'active',
        name: 'ALGO hedge',
        description: 'Protect ALGO downside.',
        sourceAssetId: 'algo',
        currentVersionId: 'version-1',
        currentVersionNumber: 1,
        currentDslVersion: '1.0.0',
        strategyHash: 'hash-1',
        createdAt: '2026-04-15T10:00:00.000Z',
        updatedAt: '2026-04-15T10:00:00.000Z',
      },
    ])

    const { Wrapper } = createWrapper()
    const { result } = renderHook(() => useStrategies('active'), { wrapper: Wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(apiClient.listStrategies).toHaveBeenCalledWith('active')
    expect(result.current.data?.[0]?.name).toBe('ALGO hedge')
  })

  it('stores freshly created strategy details under the detail query key', async () => {
    const createdStrategy = {
      id: 'strategy-1',
      ownerId: 'owner-1',
      owner: {
        id: 'owner-1',
        walletAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
        displayName: 'Ops wallet',
        createdAt: '2026-04-15T10:00:00.000Z',
      },
      status: 'active' as const,
      name: 'ALGO hedge',
      description: 'Protect ALGO downside.',
      sourceAssetId: 'algo',
      currentVersionId: 'version-1',
      currentVersionNumber: 1,
      currentDslVersion: '1.0.0',
      strategyHash: 'hash-1',
      createdAt: '2026-04-15T10:00:00.000Z',
      updatedAt: '2026-04-15T10:00:00.000Z',
      definition: {
        version: '1.0.0' as const,
        name: 'ALGO hedge',
        description: 'Protect ALGO downside.',
        sourceAssetId: 'algo',
        trigger: {
          kind: 'metric_threshold' as const,
          metricId: 'price' as const,
          operator: 'lt' as const,
          threshold: '0.18',
        },
        branches: {
          ifTrue: {
            type: 'swap' as const,
            protocolId: 'tinyman' as const,
            targetAssetId: 'usdc' as const,
          },
          ifFalse: {
            type: 'lend' as const,
            protocolId: 'folks-finance' as const,
            targetAssetId: 'algo' as const,
          },
        },
        guardrails: {
          maxSlippageBps: 100,
          cooldownSeconds: 3600,
          minBalance: '10',
          maxPositionSize: '1000',
        },
      },
      versions: [
        {
          id: 'version-1',
          versionNumber: 1,
          dslVersion: '1.0.0',
          strategyHash: 'hash-1',
          createdAt: '2026-04-15T10:00:00.000Z',
        },
      ],
    }

    vi.mocked(apiClient.createStrategy).mockResolvedValue(createdStrategy)

    const { Wrapper, queryClient } = createWrapper()
    const { result } = renderHook(() => useCreateStrategy(), { wrapper: Wrapper })

    await act(async () => {
      await result.current.mutateAsync({
        walletAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
        status: 'active',
        definition: createdStrategy.definition,
      })
    })

    expect(apiClient.createStrategy).toHaveBeenCalled()
    expect(queryClient.getQueryData(strategyQueryKeys.detail(createdStrategy.id))).toEqual(createdStrategy)
  })

  it('prepares execution proposals through the lifecycle mutation hook', async () => {
    vi.mocked(apiClient.prepareExecutionProposal).mockResolvedValue({
      auditTrail: [
        {
          actor: 'api',
          message: 'Prepared adapter intent and typed client contract call for wallet review',
          occurredAt: '2026-04-15T10:11:00.000Z',
          status: 'prepared',
        },
        {
          actor: 'api',
          message: 'Execution proposal is awaiting explicit user wallet signature',
          occurredAt: '2026-04-15T10:11:00.000Z',
          status: 'awaiting_user_signature',
        },
      ],
      attempt: {
        id: 'attempt-1',
        status: 'awaiting_user_signature',
      },
      contractCall: {
        args: {
          name: 'proposal:proposal-1:attempt:attempt-1',
        },
        contractName: 'HelloWorld',
        method: 'hello',
        network: 'localnet',
        typedClient: 'HelloWorldClient',
      },
      expiresAt: '2026-04-15T10:20:00.000Z',
      idempotencyKey: 'prepare-key',
      preparedAt: '2026-04-15T10:11:00.000Z',
      preflight: {
        checks: [
          {
            code: 'protocol_state',
            message: 'Protocol ready',
            status: 'pass',
          },
        ],
        evaluatedAt: '2026-04-15T10:10:00.000Z',
      },
      proposalId: 'proposal-1',
      protocolIntent: {
        actionType: 'swap',
        createdAt: '2026-04-15T10:11:00.000Z',
        protocolId: 'tinyman',
        sourceAssetId: 'algo',
        steps: [
          {
            description: 'Mock swap operation routed through tinyman',
            kind: 'protocol_operation',
          },
        ],
        summary: 'Mock swap intent for algo',
        targetAssetId: 'usdc',
      },
      status: 'awaiting_user_signature',
    })

    const { Wrapper, queryClient } = createWrapper()
    const { result } = renderHook(() => usePrepareExecutionProposal('proposal-1'), { wrapper: Wrapper })

    await act(async () => {
      await result.current.mutateAsync({
        idempotencyKey: 'prepare-key',
        walletAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
      })
    })

    expect(apiClient.prepareExecutionProposal).toHaveBeenCalledWith('proposal-1', {
      idempotencyKey: 'prepare-key',
      walletAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
    })
    expect(queryClient.isFetching({ queryKey: executionProposalQueryKeys.all })).toBe(0)
  })
})
