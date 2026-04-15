import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '../../test/render'
import type { ExecutionProposalDetailDto, PreparedExecutionDto } from '../../api/schemas'
import { ProposalDetailPage } from './ProposalDetailPage'
import { executePreparedExecution } from './executePreparedExecution'

const mocks = vi.hoisted(() => ({
  cancelMutation: {
    isPending: false,
    mutateAsync: vi.fn(),
  },
  executePreparedExecution: vi.fn(),
  prepareMutation: {
    isPending: false,
    mutateAsync: vi.fn(),
  },
  submitMutation: {
    isPending: false,
    isSuccess: false,
    mutateAsync: vi.fn(),
  },
}))

vi.mock('../../hooks/useAppWallet', () => ({
  useAppWallet: () => ({
    activeAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
    isConnected: true,
    providerName: 'Test Wallet',
  }),
}))

vi.mock('../../api/hooks', () => ({
  useCancelExecutionSignature: () => mocks.cancelMutation,
  useExecutionProposal: () => ({
    data: createProposal(),
    isError: false,
    isLoading: false,
  }),
  usePrepareExecutionProposal: () => mocks.prepareMutation,
  useSubmitExecutionProposal: () => mocks.submitMutation,
}))

vi.mock('./executePreparedExecution', () => ({
  executePreparedExecution: mocks.executePreparedExecution,
}))

function createProposal(): ExecutionProposalDetailDto {
  return {
    attemptCount: 0,
    attempts: [],
    branchTaken: 'ifTrue',
    expiresAt: '2026-04-15T10:20:00.000Z',
    guardrails: {
      cooldownSeconds: 3600,
      maxPositionSize: '1000',
      maxSlippageBps: 100,
      minBalance: '10',
    },
    id: 'proposal-1',
    idempotencyKey: 'proposal-key-1',
    intendedActions: [
      {
        protocolId: 'tinyman',
        targetAssetId: 'usdc',
        type: 'swap',
      },
    ],
    preflight: {
      checks: [
        {
          code: 'protocol_state',
          message: 'Protocol ready',
          status: 'pass',
        },
      ],
      evaluatedAt: '2026-04-15T10:10:00.000Z',
      protocolState: {
        checkedAt: '2026-04-15T10:10:00.000Z',
        protocolId: 'tinyman',
        status: 'ready',
      },
      quote: {
        protocolId: 'tinyman',
        quotedAt: '2026-04-15T10:10:00.000Z',
        sourceAssetId: 'algo',
        targetAssetId: 'usdc',
      },
    },
    proposedAt: '2026-04-15T10:10:00.000Z',
    quoteSnapshot: {
      id: 'quote-1',
      payload: {},
      protocolId: 'tinyman',
      quotedAt: '2026-04-15T10:10:00.000Z',
      sourceAssetId: 'algo',
      targetAssetId: 'usdc',
    },
    reason: 'Price threshold breached',
    status: 'pending',
    strategyHash: 'hash-1',
    strategyId: 'strategy-1',
    strategyVersion: '1.0.0',
    strategyVersionId: 'version-1',
    triggerSnapshot: {
      metricId: 'price',
      observedAt: '2026-04-15T10:10:00.000Z',
      observedValue: '0.17',
      operator: 'lt',
      threshold: '0.18',
    },
  }
}

function createPreparedExecution(): PreparedExecutionDto {
  const proposal = createProposal()

  return {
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
    expiresAt: proposal.expiresAt,
    idempotencyKey: 'ui:proposal-1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
    preparedAt: '2026-04-15T10:11:00.000Z',
    preflight: proposal.preflight,
    proposalId: proposal.id,
    protocolIntent: {
      actionType: 'swap',
      createdAt: '2026-04-15T10:11:00.000Z',
      guardrails: proposal.guardrails,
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
  }
}

describe('ProposalDetailPage assisted execution', () => {
  beforeEach(() => {
    mocks.cancelMutation.mutateAsync.mockReset()
    mocks.executePreparedExecution.mockReset()
    mocks.prepareMutation.mutateAsync.mockReset()
    mocks.submitMutation.mutateAsync.mockReset()
    mocks.submitMutation.isSuccess = false
  })

  it('prepares, signs, and submits an execution proposal from the review page', async () => {
    const prepared = createPreparedExecution()
    mocks.prepareMutation.mutateAsync.mockResolvedValue(prepared)
    mocks.executePreparedExecution.mockResolvedValue({
      confirmationRound: 1,
      signedPayload: {
        mode: 'unit-test',
      },
      transactionIds: ['TXID-1'],
    })
    mocks.submitMutation.mutateAsync.mockResolvedValue({
      ...createProposal(),
      status: 'confirmed',
    })

    renderWithProviders(<ProposalDetailPage />, {
      path: '/execution-proposals/:proposalId',
      route: '/execution-proposals/proposal-1',
    })

    await userEvent.click(screen.getByTestId('approve-proposal-button'))

    await waitFor(() => {
      expect(mocks.prepareMutation.mutateAsync).toHaveBeenCalledWith({
        idempotencyKey: 'ui:proposal-1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
        walletAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
      })
    })
    expect(executePreparedExecution).toHaveBeenCalledWith(
      prepared,
      expect.objectContaining({
        activeAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
      }),
    )
    expect(mocks.submitMutation.mutateAsync).toHaveBeenCalledWith({
      attemptId: 'attempt-1',
      confirmationRound: 1,
      idempotencyKey: prepared.idempotencyKey,
      signedPayload: {
        mode: 'unit-test',
      },
      transactionIds: ['TXID-1'],
    })
    expect(await screen.findByTestId('prepared-execution-summary')).toHaveTextContent('HelloWorldClient')
  })

  it('records a cancelled signature when the wallet signing step fails', async () => {
    const prepared = createPreparedExecution()
    mocks.prepareMutation.mutateAsync.mockResolvedValue(prepared)
    mocks.executePreparedExecution.mockRejectedValue(new Error('Wallet closed'))
    mocks.cancelMutation.mutateAsync.mockResolvedValue({
      ...createProposal(),
      status: 'cancelled',
    })

    renderWithProviders(<ProposalDetailPage />, {
      path: '/execution-proposals/:proposalId',
      route: '/execution-proposals/proposal-1',
    })

    await userEvent.click(screen.getByTestId('approve-proposal-button'))

    await waitFor(() => {
      expect(mocks.cancelMutation.mutateAsync).toHaveBeenCalledWith({
        attemptId: 'attempt-1',
        reason: 'Wallet closed',
      })
    })
    expect(screen.getByTestId('proposal-approval-error')).toHaveTextContent('Wallet closed')
  })
})
