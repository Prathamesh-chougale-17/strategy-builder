import { canonicalizeStrategyDslJson } from '@strategy-builder/strategy-dsl'
import { useSnackbar } from 'notistack'
import { Link, useParams } from 'react-router-dom'

import { usePauseStrategy, useStrategy, useUnpauseStrategy } from '../../api/hooks'
import { ConnectionGate } from '../../components/ConnectionGate'
import { JsonPreview } from '../../components/JsonPreview'
import { useAppWallet } from '../../hooks/useAppWallet'
import { formatDateTime, formatStatusLabel } from '../../lib/format'

export function StrategyDetailPage() {
  const { enqueueSnackbar } = useSnackbar()
  const { strategyId = '' } = useParams()
  const wallet = useAppWallet()
  const strategyQuery = useStrategy(strategyId)
  const pauseMutation = usePauseStrategy(strategyId)
  const unpauseMutation = useUnpauseStrategy(strategyId)

  if (strategyQuery.isLoading) {
    return (
      <section className="page-section">
        <div className="panel">
          <p>Loading strategy details...</p>
        </div>
      </section>
    )
  }

  if (strategyQuery.isError || !strategyQuery.data) {
    return (
      <section className="page-section">
        <div className="panel">
          <p>Unable to load the selected strategy.</p>
        </div>
      </section>
    )
  }

  const strategy = strategyQuery.data
  const compiledJson = canonicalizeStrategyDslJson(strategy.definition)
  const isPaused = strategy.status === 'paused'

  return (
    <section className="page-section">
      <div className="page-header with-actions">
        <div>
          <p className="eyebrow">Strategy details</p>
          <h1>{strategy.name}</h1>
          <p className="page-copy">{strategy.description ?? 'No operator description supplied.'}</p>
        </div>
        <div className="page-actions">
          <Link className="secondary-button" to={`/strategies/${strategy.id}/edit`}>
            Edit definition
          </Link>
          <button
            className="primary-button"
            disabled={!wallet.isConnected || pauseMutation.isPending || unpauseMutation.isPending}
            onClick={async () => {
              try {
                if (isPaused) {
                  await unpauseMutation.mutateAsync()
                  enqueueSnackbar('Strategy unpaused.', { variant: 'success' })
                } else {
                  await pauseMutation.mutateAsync()
                  enqueueSnackbar('Strategy paused.', { variant: 'success' })
                }
              } catch {
                enqueueSnackbar('Unable to update the strategy status.', { variant: 'error' })
              }
            }}
            type="button"
          >
            {isPaused ? 'Unpause strategy' : 'Pause strategy'}
          </button>
        </div>
      </div>

      {!wallet.isConnected && (
        <ConnectionGate
          body="Viewing is open, but pausing or unpausing still requires a connected wallet to make the operator intent explicit."
          title="Connect a wallet for control actions"
        />
      )}

      <div className="detail-grid">
        <section className="panel">
          <div className="detail-list">
            <div>
              <span className="detail-label">Status</span>
              <strong className={`status-badge status-${strategy.status}`}>{formatStatusLabel(strategy.status)}</strong>
            </div>
            <div>
              <span className="detail-label">Source asset</span>
              <strong>{strategy.sourceAssetId.toUpperCase()}</strong>
            </div>
            <div>
              <span className="detail-label">Current version</span>
              <strong>Version {strategy.currentVersionNumber}</strong>
            </div>
            <div>
              <span className="detail-label">Last updated</span>
              <strong>{formatDateTime(strategy.updatedAt)}</strong>
            </div>
          </div>

          <div className="detail-subsection">
            <p className="eyebrow">Trigger</p>
            <h3>
              {strategy.definition.trigger.metricId} {strategy.definition.trigger.operator} {strategy.definition.trigger.threshold}
            </h3>
          </div>

          <div className="branch-grid">
            <article className="branch-card">
              <p className="eyebrow">THEN branch</p>
              <h4>{strategy.definition.branches.ifTrue.type}</h4>
              <p>
                {strategy.definition.branches.ifTrue.protocolId} → {strategy.definition.branches.ifTrue.targetAssetId}
              </p>
            </article>
            <article className="branch-card">
              <p className="eyebrow">ELSE branch</p>
              <h4>{strategy.definition.branches.ifFalse.type}</h4>
              <p>
                {strategy.definition.branches.ifFalse.protocolId} → {strategy.definition.branches.ifFalse.targetAssetId}
              </p>
            </article>
          </div>

          <div className="form-grid form-grid-two">
            <article className="guardrail-card">
              <span>Max slippage</span>
              <strong>{strategy.definition.guardrails.maxSlippageBps} bps</strong>
            </article>
            <article className="guardrail-card">
              <span>Cooldown</span>
              <strong>{strategy.definition.guardrails.cooldownSeconds}s</strong>
            </article>
            <article className="guardrail-card">
              <span>Minimum balance</span>
              <strong>{strategy.definition.guardrails.minBalance}</strong>
            </article>
            <article className="guardrail-card">
              <span>Maximum position size</span>
              <strong>{strategy.definition.guardrails.maxPositionSize}</strong>
            </article>
          </div>
        </section>

        <section className="stack-panel">
          <JsonPreview title="Canonical DSL JSON" value={compiledJson} />
          <section className="panel">
            <div className="panel-header">
              <div>
                <p className="eyebrow">Immutable history</p>
                <h3>Version trail</h3>
              </div>
            </div>

            <div className="stack-list">
              {strategy.versions.map((version) => (
                <article className="stack-card" key={version.id}>
                  <div>
                    <h4>Version {version.versionNumber}</h4>
                    <p>{version.strategyHash}</p>
                  </div>
                  <div className="stack-meta">
                    <span>{version.dslVersion}</span>
                    <span>{formatDateTime(version.createdAt)}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </section>
      </div>
    </section>
  )
}
