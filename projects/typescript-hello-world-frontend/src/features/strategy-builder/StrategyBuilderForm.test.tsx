import userEvent from '@testing-library/user-event'
import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '../../test/render'
import { StrategyBuilderForm } from './StrategyBuilderForm'
import { createDefaultStrategyBuilderDraft } from './strategy-builder'

describe('StrategyBuilderForm', () => {
  it('sanitizes protocol and target asset when branch action type changes', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()

    renderWithProviders(
      <StrategyBuilderForm
        draft={createDefaultStrategyBuilderDraft()}
        errors={{}}
        generalErrors={[]}
        isSubmitting={false}
        mode="create"
        onChange={handleChange}
        onSubmit={vi.fn()}
        walletConnected
      />,
    )

    await user.selectOptions(screen.getByTestId('ifTrue-action-type'), 'lend')

    expect(handleChange).toHaveBeenCalled()
    const nextDraft = handleChange.mock.lastCall?.[0]
    expect(nextDraft.ifTrue.type).toBe('lend')
    expect(nextDraft.ifTrue.protocolId).toBe('folks-finance')
    expect(nextDraft.ifTrue.targetAssetId).toBe('algo')
  })

  it('re-sanitizes branch assets when the source asset changes', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()

    renderWithProviders(
      <StrategyBuilderForm
        draft={createDefaultStrategyBuilderDraft()}
        errors={{}}
        generalErrors={[]}
        isSubmitting={false}
        mode="create"
        onChange={handleChange}
        onSubmit={vi.fn()}
        walletConnected
      />,
    )

    await user.selectOptions(screen.getByLabelText(/source asset/i), 'usdc')

    const nextDraft = handleChange.mock.lastCall?.[0]
    expect(nextDraft.sourceAssetId).toBe('usdc')
    expect(nextDraft.ifTrue.targetAssetId).toBe('algo')
    expect(nextDraft.ifFalse.targetAssetId).toBe('usdc')
  })
})
