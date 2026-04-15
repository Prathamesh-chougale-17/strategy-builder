import userEvent from '@testing-library/user-event'
import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '../../test/render'
import { StrategyEditorPage } from './StrategyEditorPage'

const createStrategyMutation = {
  isPending: false,
  mutateAsync: vi.fn(),
}

const updateStrategyMutation = {
  isPending: false,
  mutateAsync: vi.fn(),
}

const strategyHooks = vi.hoisted(() => ({
  useStrategy: vi.fn(),
  useCreateStrategy: vi.fn(),
  useUpdateStrategy: vi.fn(),
}))

const walletHook = vi.hoisted(() => ({
  useAppWallet: vi.fn(),
}))

vi.mock('../../api/hooks', () => strategyHooks)
vi.mock('../../hooks/useAppWallet', () => walletHook)

describe('StrategyEditorPage', () => {
  beforeEach(() => {
    strategyHooks.useStrategy.mockReturnValue({
      isLoading: false,
      isError: false,
      data: undefined,
    })
    strategyHooks.useCreateStrategy.mockReturnValue(createStrategyMutation)
    strategyHooks.useUpdateStrategy.mockReturnValue(updateStrategyMutation)
    createStrategyMutation.mutateAsync.mockReset()
    updateStrategyMutation.mutateAsync.mockReset()
  })

  it('shows a connection gate and disables saving when the wallet is disconnected', () => {
    walletHook.useAppWallet.mockReturnValue({
      activeAddress: undefined,
      isConnected: false,
      providerName: undefined,
    })

    renderWithProviders(<StrategyEditorPage mode="create" />, {
      path: '/strategies/new',
      route: '/strategies/new',
    })

    expect(screen.getByTestId('wallet-connection-gate')).toBeInTheDocument()
    expect(screen.getByTestId('save-strategy-button')).toBeDisabled()
  })

  it('shows inline validation errors and blocks submission for invalid drafts', async () => {
    const user = userEvent.setup()

    walletHook.useAppWallet.mockReturnValue({
      activeAddress: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
      isConnected: true,
      providerName: 'E2E Wallet',
    })

    renderWithProviders(<StrategyEditorPage mode="create" />, {
      path: '/strategies/new',
      route: '/strategies/new',
    })

    await user.type(screen.getByTestId('strategy-name-input'), 'ALGO hedge')
    await user.clear(screen.getByLabelText(/minimum balance/i))
    await user.type(screen.getByLabelText(/minimum balance/i), '50')
    await user.clear(screen.getByLabelText(/maximum position size/i))
    await user.type(screen.getByLabelText(/maximum position size/i), '5')
    await user.click(screen.getByTestId('save-strategy-button'))

    expect(screen.getByText(/greater than or equal to minBalance/i)).toBeInTheDocument()
    expect(createStrategyMutation.mutateAsync).not.toHaveBeenCalled()
  })
})
