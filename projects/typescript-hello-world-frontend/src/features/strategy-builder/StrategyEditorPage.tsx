import { useSnackbar } from 'notistack'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

import { FrontendApiError } from '../../api/client'
import { useCreateStrategy, useStrategy, useUpdateStrategy } from '../../api/hooks'
import { ConnectionGate } from '../../components/ConnectionGate'
import { JsonPreview } from '../../components/JsonPreview'
import { LoadingState } from '../../components/LoadingState'
import { PageHeader } from '../../components/PageHeader'
import { useAppWallet } from '../../hooks/useAppWallet'
import { StrategyBuilderForm } from './StrategyBuilderForm'
import {
  compileStrategyBuilderDraft,
  createDefaultStrategyBuilderDraft,
  createStrategyBuilderDraftFromDefinition,
  normalizeApiValidationErrors,
  type StrategyBuilderDraft,
} from './strategy-builder'

interface StrategyEditorPageProps {
  mode: 'create' | 'edit'
}

export function StrategyEditorPage({ mode }: StrategyEditorPageProps) {
  const navigate = useNavigate()
  const { enqueueSnackbar } = useSnackbar()
  const { strategyId = '' } = useParams()
  const wallet = useAppWallet()
  const strategyQuery = useStrategy(mode === 'edit' ? strategyId : '')
  const createMutation = useCreateStrategy()
  const updateMutation = useUpdateStrategy(strategyId)
  const [draft, setDraft] = useState<StrategyBuilderDraft>(createDefaultStrategyBuilderDraft())
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const [serverGeneralErrors, setServerGeneralErrors] = useState<string[]>([])

  useEffect(() => {
    if (mode === 'edit' && strategyQuery.data) {
      setDraft(createStrategyBuilderDraftFromDefinition(strategyQuery.data.definition, strategyQuery.data.status))
    }
  }, [mode, strategyQuery.data])

  const compileResult = useMemo(() => compileStrategyBuilderDraft(draft), [draft])
  const mergedErrors = { ...compileResult.errors, ...serverErrors }
  const generalErrors = [...compileResult.generalErrors, ...serverGeneralErrors]

  const isSubmitting = createMutation.isPending || updateMutation.isPending

  async function handleSubmit() {
    setServerErrors({})
    setServerGeneralErrors([])

    if (!compileResult.isValid || !compileResult.definition) {
      enqueueSnackbar('Fix the highlighted strategy errors before saving.', { variant: 'warning' })
      return
    }

    if (!wallet.activeAddress) {
      enqueueSnackbar('Connect a wallet before saving this strategy.', { variant: 'info' })
      return
    }

    try {
      const strategy =
        mode === 'create'
          ? await createMutation.mutateAsync({
              walletAddress: wallet.activeAddress,
              status: draft.status,
              definition: compileResult.definition,
            })
          : await updateMutation.mutateAsync({
              walletAddress: wallet.activeAddress,
              definition: compileResult.definition,
            })

      enqueueSnackbar(mode === 'create' ? 'Strategy created.' : 'Strategy updated.', { variant: 'success' })
      await navigate(`/strategies/${strategy.id}`)
    } catch (error) {
      if (error instanceof FrontendApiError) {
        const normalized = normalizeApiValidationErrors(error.details)
        setServerErrors(normalized.errors)
        setServerGeneralErrors(normalized.generalErrors.length > 0 ? normalized.generalErrors : [error.message])
      } else {
        setServerGeneralErrors(['Unexpected error while saving the strategy.'])
      }
    }
  }

  if (mode === 'edit' && strategyQuery.isLoading) {
    return (
      <section className="grid gap-4">
        <LoadingState rows={4} />
      </section>
    )
  }

  if (mode === 'edit' && strategyQuery.isError) {
    return (
      <section className="grid gap-4">
        <Alert variant="destructive">
          <AlertTitle>Unable to load strategy</AlertTitle>
          <AlertDescription>This strategy could not be loaded for editing.</AlertDescription>
        </Alert>
      </section>
    )
  }

  return (
    <section className="grid gap-6">
      <PageHeader
        description="The preview panel shows the exact DSL JSON sent to the API. Unsupported protocol or asset combinations are blocked before submission."
        eyebrow={mode === 'create' ? 'Create strategy' : 'Edit strategy'}
        title={mode === 'create' ? 'Build a constrained automation rule' : 'Adjust the current live definition'}
      />

      {!wallet.isConnected ? (
        <ConnectionGate
          body="You can fill in the builder before connecting, but saving and review actions stay disabled until a wallet is attached."
          title="Wallet connection gates persistence"
        />
      ) : null}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
        <StrategyBuilderForm
          draft={draft}
          errors={mergedErrors}
          generalErrors={generalErrors}
          isSubmitting={isSubmitting}
          mode={mode}
          onChange={setDraft}
          onSubmit={handleSubmit}
          walletConnected={wallet.isConnected}
        />

        <div className="xl:sticky xl:top-6">
          <JsonPreview title="Canonical DSL JSON" value={compileResult.compiledJson} />
        </div>
      </div>
    </section>
  )
}
