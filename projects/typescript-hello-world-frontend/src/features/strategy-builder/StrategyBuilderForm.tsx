import { supportedAssets } from '@strategy-builder/shared-domain'

import { InlineFieldError } from '../../components/InlineFieldError'
import {
  ACTION_OPTIONS,
  CREATE_STATUS_OPTIONS,
  METRIC_OPTIONS,
  OPERATOR_OPTIONS,
  getSupportedProtocolsForAction,
  getTargetAssetOptions,
  sanitizeStrategyBuilderDraft,
  type StrategyBuilderDraft,
} from './strategy-builder'

interface StrategyBuilderFormProps {
  draft: StrategyBuilderDraft
  mode: 'create' | 'edit'
  errors: Record<string, string>
  generalErrors: string[]
  isSubmitting: boolean
  walletConnected: boolean
  onChange: (nextDraft: StrategyBuilderDraft) => void
  onSubmit: () => void
}

type BranchKey = 'ifTrue' | 'ifFalse'

function getBranchTitle(branchKey: BranchKey): string {
  return branchKey === 'ifTrue' ? 'THEN path' : 'ELSE path'
}

export function StrategyBuilderForm({
  draft,
  mode,
  errors,
  generalErrors,
  isSubmitting,
  walletConnected,
  onChange,
  onSubmit,
}: StrategyBuilderFormProps) {
  const pushDraft = (nextDraft: StrategyBuilderDraft) => onChange(sanitizeStrategyBuilderDraft(nextDraft))

  const updateBranch = <TKey extends keyof StrategyBuilderDraft['ifTrue']>(
    branchKey: BranchKey,
    field: TKey,
    value: StrategyBuilderDraft['ifTrue'][TKey],
  ) => {
    pushDraft({
      ...draft,
      [branchKey]: {
        ...draft[branchKey],
        [field]: value,
      },
    })
  }

  return (
    <form
      className="builder-grid"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">Strategy basics</p>
            <h3>Define the one supported automation rule</h3>
          </div>
        </div>

        {generalErrors.length > 0 && (
          <div className="error-summary" role="alert">
            {generalErrors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        )}

        <div className="form-grid">
          {mode === 'create' && (
            <label className="field">
              <span>Status</span>
              <select
                data-testid="strategy-status-select"
                value={draft.status}
                onChange={(event) => pushDraft({ ...draft, status: event.target.value as StrategyBuilderDraft['status'] })}
              >
                {CREATE_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="field field-span-full">
            <span>Strategy name</span>
            <input
              data-testid="strategy-name-input"
              placeholder="ALGO protection threshold"
              type="text"
              value={draft.name}
              onChange={(event) => pushDraft({ ...draft, name: event.target.value })}
            />
            <InlineFieldError message={errors.name} />
          </label>

          <label className="field field-span-full">
            <span>Description</span>
            <textarea
              placeholder="Explain the operator intent in plain language."
              rows={3}
              value={draft.description}
              onChange={(event) => pushDraft({ ...draft, description: event.target.value })}
            />
            <InlineFieldError message={errors.description} />
          </label>

          <label className="field">
            <span>Source asset</span>
            <select
              value={draft.sourceAssetId}
              onChange={(event) =>
                pushDraft({
                  ...draft,
                  sourceAssetId: event.target.value as StrategyBuilderDraft['sourceAssetId'],
                })
              }
            >
              {supportedAssets.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.symbol}
                </option>
              ))}
            </select>
            <InlineFieldError message={errors.sourceAssetId} />
          </label>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">Trigger</p>
            <h3>One metric threshold only</h3>
          </div>
        </div>

        <div className="form-grid form-grid-three">
          <label className="field">
            <span>Metric</span>
            <select
              value={draft.triggerMetricId}
              onChange={(event) =>
                pushDraft({
                  ...draft,
                  triggerMetricId: event.target.value as StrategyBuilderDraft['triggerMetricId'],
                })
              }
            >
              {METRIC_OPTIONS.map((metricId) => (
                <option key={metricId} value={metricId}>
                  {metricId}
                </option>
              ))}
            </select>
            <InlineFieldError message={errors['trigger.metricId']} />
          </label>

          <label className="field">
            <span>Operator</span>
            <select
              value={draft.triggerOperator}
              onChange={(event) =>
                pushDraft({
                  ...draft,
                  triggerOperator: event.target.value as StrategyBuilderDraft['triggerOperator'],
                })
              }
            >
              {OPERATOR_OPTIONS.map((operator) => (
                <option key={operator} value={operator}>
                  {operator}
                </option>
              ))}
            </select>
            <InlineFieldError message={errors['trigger.operator']} />
          </label>

          <label className="field">
            <span>Threshold</span>
            <input
              data-testid="trigger-threshold-input"
              inputMode="decimal"
              type="text"
              value={draft.triggerThreshold}
              onChange={(event) => pushDraft({ ...draft, triggerThreshold: event.target.value })}
            />
            <InlineFieldError message={errors['trigger.threshold']} />
          </label>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">Branching</p>
            <h3>Exactly one IF / ELSE branch</h3>
          </div>
        </div>

        <div className="branch-grid">
          {(['ifTrue', 'ifFalse'] as const).map((branchKey) => {
            const branch = draft[branchKey]
            const protocols = getSupportedProtocolsForAction(branch.type)
            const targetAssetOptions = getTargetAssetOptions(branch.type, draft.sourceAssetId)

            return (
              <section className="branch-card" key={branchKey}>
                <p className="eyebrow">{getBranchTitle(branchKey)}</p>
                <div className="form-grid">
                  <label className="field">
                    <span>Action type</span>
                    <select
                      data-testid={`${branchKey}-action-type`}
                      value={branch.type}
                      onChange={(event) =>
                        updateBranch(branchKey, 'type', event.target.value as StrategyBuilderDraft['ifTrue']['type'])
                      }
                    >
                      {ACTION_OPTIONS.map((actionType) => (
                        <option key={actionType} value={actionType}>
                          {actionType}
                        </option>
                      ))}
                    </select>
                    <InlineFieldError message={errors[`branches.${branchKey}.type`]} />
                  </label>

                  <label className="field">
                    <span>Protocol</span>
                    <select
                      value={branch.protocolId}
                      onChange={(event) => updateBranch(branchKey, 'protocolId', event.target.value)}
                    >
                      {protocols.map((protocol) => (
                        <option key={protocol.id} value={protocol.id}>
                          {protocol.displayName}
                        </option>
                      ))}
                    </select>
                    <InlineFieldError message={errors[`branches.${branchKey}.protocolId`]} />
                  </label>

                  <label className="field">
                    <span>Target asset</span>
                    <select
                      value={branch.targetAssetId}
                      onChange={(event) =>
                        updateBranch(branchKey, 'targetAssetId', event.target.value as StrategyBuilderDraft['ifTrue']['targetAssetId'])
                      }
                    >
                      {targetAssetOptions.map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {asset.symbol}
                        </option>
                      ))}
                    </select>
                    <InlineFieldError message={errors[`branches.${branchKey}.targetAssetId`]} />
                  </label>
                </div>
              </section>
            )
          })}
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">Guardrails</p>
            <h3>Visible safety constraints</h3>
          </div>
        </div>

        <div className="form-grid form-grid-two">
          <label className="field">
            <span>Max slippage (bps)</span>
            <input
              inputMode="numeric"
              type="text"
              value={draft.maxSlippageBps}
              onChange={(event) => pushDraft({ ...draft, maxSlippageBps: event.target.value })}
            />
            <InlineFieldError message={errors['guardrails.maxSlippageBps']} />
          </label>

          <label className="field">
            <span>Cooldown (seconds)</span>
            <input
              inputMode="numeric"
              type="text"
              value={draft.cooldownSeconds}
              onChange={(event) => pushDraft({ ...draft, cooldownSeconds: event.target.value })}
            />
            <InlineFieldError message={errors['guardrails.cooldownSeconds']} />
          </label>

          <label className="field">
            <span>Minimum balance</span>
            <input
              inputMode="decimal"
              type="text"
              value={draft.minBalance}
              onChange={(event) => pushDraft({ ...draft, minBalance: event.target.value })}
            />
            <InlineFieldError message={errors['guardrails.minBalance']} />
          </label>

          <label className="field">
            <span>Maximum position size</span>
            <input
              inputMode="decimal"
              type="text"
              value={draft.maxPositionSize}
              onChange={(event) => pushDraft({ ...draft, maxPositionSize: event.target.value })}
            />
            <InlineFieldError message={errors['guardrails.maxPositionSize']} />
          </label>
        </div>
      </section>

      <div className="form-actions">
        {!walletConnected && <p className="wallet-hint">Connect a wallet to create or update a strategy.</p>}
        <button
          className="primary-button"
          data-testid="save-strategy-button"
          disabled={!walletConnected || isSubmitting}
          type="submit"
        >
          {isSubmitting ? 'Saving...' : mode === 'create' ? 'Create strategy' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}
