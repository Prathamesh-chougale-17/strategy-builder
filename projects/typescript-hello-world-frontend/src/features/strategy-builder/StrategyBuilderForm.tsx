import { supportedAssets, type SupportedAssetId } from '@strategy-builder/shared-domain'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

import { InlineFieldError } from '../../components/InlineFieldError'
import { SelectField } from '../../components/SelectField'
import { formatStatusLabel } from '../../lib/format'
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
      className="grid content-start gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <Card>
        <CardHeader>
          <CardDescription>Strategy basics</CardDescription>
          <CardTitle>Define the one supported automation rule</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          {generalErrors.length > 0 ? (
            <Alert role="alert" variant="destructive">
              <AlertTitle>Fix strategy errors</AlertTitle>
              <AlertDescription className="grid gap-1">
                {generalErrors.map((error) => (
                  <span key={error}>{error}</span>
                ))}
              </AlertDescription>
            </Alert>
          ) : null}

          <FieldGroup className="grid gap-5 md:grid-cols-2">
            {mode === 'create' ? (
              <Field>
                <FieldLabel htmlFor="strategy-status">Status</FieldLabel>
                <SelectField
                  id="strategy-status"
                  testId="strategy-status-select"
                  onChange={(status) => pushDraft({ ...draft, status })}
                  options={CREATE_STATUS_OPTIONS.map((status) => ({
                    label: formatStatusLabel(status),
                    value: status,
                  }))}
                  value={draft.status}
                />
              </Field>
            ) : null}

            <Field className="md:col-span-2" data-invalid={Boolean(errors.name)}>
              <FieldLabel htmlFor="strategy-name">Strategy name</FieldLabel>
              <Input
                aria-invalid={Boolean(errors.name)}
                data-testid="strategy-name-input"
                id="strategy-name"
                onChange={(event) => pushDraft({ ...draft, name: event.target.value })}
                placeholder="ALGO protection threshold"
                type="text"
                value={draft.name}
              />
              <InlineFieldError message={errors.name} />
            </Field>

            <Field className="md:col-span-2" data-invalid={Boolean(errors.description)}>
              <FieldLabel htmlFor="strategy-description">Description</FieldLabel>
              <Textarea
                aria-invalid={Boolean(errors.description)}
                id="strategy-description"
                onChange={(event) => pushDraft({ ...draft, description: event.target.value })}
                placeholder="Explain the operator intent in plain language."
                rows={3}
                value={draft.description}
              />
              <InlineFieldError message={errors.description} />
            </Field>

            <Field data-invalid={Boolean(errors.sourceAssetId)}>
              <FieldLabel htmlFor="source-asset">Source asset</FieldLabel>
              <SelectField
                id="source-asset"
                onChange={(sourceAssetId) =>
                  pushDraft({
                    ...draft,
                    sourceAssetId: sourceAssetId as SupportedAssetId,
                  })
                }
                options={supportedAssets.map((asset) => ({
                  label: asset.symbol,
                  value: asset.id,
                }))}
                value={draft.sourceAssetId}
              />
              <InlineFieldError message={errors.sourceAssetId} />
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardDescription>Trigger</CardDescription>
          <CardTitle>One metric threshold only</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-5 md:grid-cols-3">
            <Field data-invalid={Boolean(errors['trigger.metricId'])}>
              <FieldLabel htmlFor="trigger-metric">Metric</FieldLabel>
              <SelectField
                id="trigger-metric"
                onChange={(triggerMetricId) =>
                  pushDraft({
                    ...draft,
                    triggerMetricId,
                  })
                }
                options={METRIC_OPTIONS.map((metricId) => ({
                  label: metricId,
                  value: metricId,
                }))}
                value={draft.triggerMetricId}
              />
              <InlineFieldError message={errors['trigger.metricId']} />
            </Field>

            <Field data-invalid={Boolean(errors['trigger.operator'])}>
              <FieldLabel htmlFor="trigger-operator">Operator</FieldLabel>
              <SelectField
                id="trigger-operator"
                onChange={(triggerOperator) =>
                  pushDraft({
                    ...draft,
                    triggerOperator,
                  })
                }
                options={OPERATOR_OPTIONS.map((operator) => ({
                  label: operator,
                  value: operator,
                }))}
                value={draft.triggerOperator}
              />
              <InlineFieldError message={errors['trigger.operator']} />
            </Field>

            <Field data-invalid={Boolean(errors['trigger.threshold'])}>
              <FieldLabel htmlFor="trigger-threshold">Threshold</FieldLabel>
              <Input
                aria-invalid={Boolean(errors['trigger.threshold'])}
                data-testid="trigger-threshold-input"
                id="trigger-threshold"
                inputMode="decimal"
                onChange={(event) => pushDraft({ ...draft, triggerThreshold: event.target.value })}
                type="text"
                value={draft.triggerThreshold}
              />
              <InlineFieldError message={errors['trigger.threshold']} />
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardDescription>Branching</CardDescription>
          <CardTitle>Exactly one IF / ELSE branch</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 xl:grid-cols-2">
            {(['ifTrue', 'ifFalse'] as const).map((branchKey) => {
              const branch = draft[branchKey]
              const protocols = getSupportedProtocolsForAction(branch.type)
              const targetAssetOptions = getTargetAssetOptions(branch.type, draft.sourceAssetId)

              return (
                <Card className="bg-muted/25" key={branchKey}>
                  <CardHeader>
                    <Badge className="w-fit" variant="outline">
                      {getBranchTitle(branchKey)}
                    </Badge>
                    <CardTitle className="text-lg">{branchKey === 'ifTrue' ? 'If condition is true' : 'If condition is false'}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <FieldGroup>
                      <Field data-invalid={Boolean(errors[`branches.${branchKey}.type`])}>
                        <FieldLabel htmlFor={`${branchKey}-action-type-select`}>Action type</FieldLabel>
                        <SelectField
                          id={`${branchKey}-action-type-select`}
                          testId={`${branchKey}-action-type`}
                          onChange={(actionType) => updateBranch(branchKey, 'type', actionType)}
                          options={ACTION_OPTIONS.map((actionType) => ({
                            label: actionType,
                            value: actionType,
                          }))}
                          value={branch.type}
                        />
                        <InlineFieldError message={errors[`branches.${branchKey}.type`]} />
                      </Field>

                      <Field data-invalid={Boolean(errors[`branches.${branchKey}.protocolId`])}>
                        <FieldLabel htmlFor={`${branchKey}-protocol`}>Protocol</FieldLabel>
                        <SelectField
                          id={`${branchKey}-protocol`}
                          onChange={(protocolId) => updateBranch(branchKey, 'protocolId', protocolId)}
                          options={protocols.map((protocol) => ({
                            label: protocol.displayName,
                            value: protocol.id,
                          }))}
                          value={branch.protocolId}
                        />
                        <InlineFieldError message={errors[`branches.${branchKey}.protocolId`]} />
                      </Field>

                      <Field data-invalid={Boolean(errors[`branches.${branchKey}.targetAssetId`])}>
                        <FieldLabel htmlFor={`${branchKey}-target-asset`}>Target asset</FieldLabel>
                        <SelectField
                          id={`${branchKey}-target-asset`}
                          onChange={(targetAssetId) =>
                            updateBranch(branchKey, 'targetAssetId', targetAssetId as SupportedAssetId)
                          }
                          options={targetAssetOptions.map((asset) => ({
                            label: asset.symbol,
                            value: asset.id,
                          }))}
                          value={branch.targetAssetId}
                        />
                        <InlineFieldError message={errors[`branches.${branchKey}.targetAssetId`]} />
                      </Field>
                    </FieldGroup>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardDescription>Guardrails</CardDescription>
          <CardTitle>Visible safety constraints</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldSet>
            <FieldLegend>Preflight limits shown before signing</FieldLegend>
            <FieldDescription>These values become part of the compiled DSL and proposal review surface.</FieldDescription>
            <FieldGroup className="grid gap-5 md:grid-cols-2">
              <Field data-invalid={Boolean(errors['guardrails.maxSlippageBps'])}>
                <FieldLabel htmlFor="max-slippage-bps">Max slippage (bps)</FieldLabel>
                <Input
                  aria-invalid={Boolean(errors['guardrails.maxSlippageBps'])}
                  id="max-slippage-bps"
                  inputMode="numeric"
                  onChange={(event) => pushDraft({ ...draft, maxSlippageBps: event.target.value })}
                  type="text"
                  value={draft.maxSlippageBps}
                />
                <InlineFieldError message={errors['guardrails.maxSlippageBps']} />
              </Field>

              <Field data-invalid={Boolean(errors['guardrails.cooldownSeconds'])}>
                <FieldLabel htmlFor="cooldown-seconds">Cooldown (seconds)</FieldLabel>
                <Input
                  aria-invalid={Boolean(errors['guardrails.cooldownSeconds'])}
                  id="cooldown-seconds"
                  inputMode="numeric"
                  onChange={(event) => pushDraft({ ...draft, cooldownSeconds: event.target.value })}
                  type="text"
                  value={draft.cooldownSeconds}
                />
                <InlineFieldError message={errors['guardrails.cooldownSeconds']} />
              </Field>

              <Field data-invalid={Boolean(errors['guardrails.minBalance'])}>
                <FieldLabel htmlFor="min-balance">Minimum balance</FieldLabel>
                <Input
                  aria-invalid={Boolean(errors['guardrails.minBalance'])}
                  id="min-balance"
                  inputMode="decimal"
                  onChange={(event) => pushDraft({ ...draft, minBalance: event.target.value })}
                  type="text"
                  value={draft.minBalance}
                />
                <InlineFieldError message={errors['guardrails.minBalance']} />
              </Field>

              <Field data-invalid={Boolean(errors['guardrails.maxPositionSize'])}>
                <FieldLabel htmlFor="max-position-size">Maximum position size</FieldLabel>
                <Input
                  aria-invalid={Boolean(errors['guardrails.maxPositionSize'])}
                  id="max-position-size"
                  inputMode="decimal"
                  onChange={(event) => pushDraft({ ...draft, maxPositionSize: event.target.value })}
                  type="text"
                  value={draft.maxPositionSize}
                />
                <InlineFieldError message={errors['guardrails.maxPositionSize']} />
              </Field>
            </FieldGroup>
          </FieldSet>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          {!walletConnected ? (
            <p className="text-sm text-muted-foreground">Connect a wallet to create or update a strategy.</p>
          ) : (
            <p className="text-sm text-muted-foreground">Saving records the canonical strategy version for keeper review.</p>
          )}
          <Button data-testid="save-strategy-button" disabled={!walletConnected || isSubmitting} type="submit">
            {isSubmitting ? 'Saving...' : mode === 'create' ? 'Create strategy' : 'Save changes'}
          </Button>
        </CardContent>
      </Card>
    </form>
  )
}
