import { canonicalizeStrategyDslJson } from '@strategy-builder/strategy-dsl'
import { useSnackbar } from 'notistack'
import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

import { usePauseStrategy, useStrategy, useUnpauseStrategy } from '../../api/hooks'
import { ActionLink } from '../../components/ActionLink'
import { ConnectionGate } from '../../components/ConnectionGate'
import { JsonPreview } from '../../components/JsonPreview'
import { LoadingState } from '../../components/LoadingState'
import { PageHeader } from '../../components/PageHeader'
import { StatusBadge } from '../../components/StatusBadge'
import { useAppWallet } from '../../hooks/useAppWallet'
import { formatDateTime } from '../../lib/format'

export function StrategyDetailPage() {
  const { enqueueSnackbar } = useSnackbar()
  const { strategyId = '' } = useParams()
  const wallet = useAppWallet()
  const strategyQuery = useStrategy(strategyId)
  const pauseMutation = usePauseStrategy(strategyId)
  const unpauseMutation = useUnpauseStrategy(strategyId)

  if (strategyQuery.isLoading) {
    return <LoadingState rows={4} />
  }

  if (strategyQuery.isError || !strategyQuery.data) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Unable to load strategy</AlertTitle>
        <AlertDescription>The selected strategy could not be loaded.</AlertDescription>
      </Alert>
    )
  }

  const strategy = strategyQuery.data
  const compiledJson = canonicalizeStrategyDslJson(strategy.definition)
  const isPaused = strategy.status === 'paused'

  return (
    <section className="grid min-w-0 gap-6">
      <PageHeader
        actions={
          <>
            <ActionLink to={`/strategies/${strategy.id}/edit`} variant="outline">
              Edit definition
            </ActionLink>
            <Button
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
            </Button>
          </>
        }
        description={strategy.description ?? 'No operator description supplied.'}
        eyebrow="Strategy details"
        title={strategy.name}
      />

      {!wallet.isConnected ? (
        <ConnectionGate
          body="Viewing is open, but pausing or unpausing still requires a connected wallet to make the operator intent explicit."
          title="Connect a wallet for control actions"
        />
      ) : null}

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <Card className="min-w-0">
          <CardHeader>
            <CardDescription>Policy summary</CardDescription>
            <CardTitle>Current strategy state</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <SummaryTile label="Status" value={<StatusBadge status={strategy.status} />} />
              <SummaryTile label="Source asset" value={strategy.sourceAssetId.toUpperCase()} />
              <SummaryTile label="Current version" value={`Version ${strategy.currentVersionNumber}`} />
              <SummaryTile label="Last updated" value={formatDateTime(strategy.updatedAt)} />
            </div>

            <Card className="bg-muted/25">
              <CardHeader>
                <CardDescription>Trigger</CardDescription>
                <CardTitle className="text-xl">
                  {strategy.definition.trigger.metricId} {strategy.definition.trigger.operator} {strategy.definition.trigger.threshold}
                </CardTitle>
              </CardHeader>
            </Card>

            <div className="grid gap-3 md:grid-cols-2">
              <BranchCard
                label="THEN branch"
                protocolId={strategy.definition.branches.ifTrue.protocolId}
                targetAssetId={strategy.definition.branches.ifTrue.targetAssetId}
                type={strategy.definition.branches.ifTrue.type}
              />
              <BranchCard
                label="ELSE branch"
                protocolId={strategy.definition.branches.ifFalse.protocolId}
                targetAssetId={strategy.definition.branches.ifFalse.targetAssetId}
                type={strategy.definition.branches.ifFalse.type}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <SummaryTile label="Max slippage" value={`${strategy.definition.guardrails.maxSlippageBps} bps`} />
              <SummaryTile label="Cooldown" value={`${strategy.definition.guardrails.cooldownSeconds}s`} />
              <SummaryTile label="Minimum balance" value={strategy.definition.guardrails.minBalance} />
              <SummaryTile label="Maximum position size" value={strategy.definition.guardrails.maxPositionSize} />
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0 overflow-hidden">
          <Tabs defaultValue="compiled" className="min-w-0 gap-0 overflow-hidden">
            <CardHeader className="min-w-0 border-b">
              <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <CardDescription>Strategy definition</CardDescription>
                  <CardTitle>Compiled DSL and immutable history</CardTitle>
                </div>
                <TabsList className="w-full min-w-0 self-start sm:w-fit">
                  <TabsTrigger className="min-w-0 truncate px-2 sm:flex-none sm:px-3" value="compiled">
                    Compiled DSL
                  </TabsTrigger>
                  <TabsTrigger className="min-w-0 truncate px-2 sm:flex-none sm:px-3" value="history">
                    Version history
                  </TabsTrigger>
                </TabsList>
              </div>
            </CardHeader>
            <CardContent className="min-w-0 max-w-full overflow-hidden pt-4">
              <TabsContent value="compiled" className="m-0 min-w-0 max-w-full">
                <JsonPreview framed={false} title="Canonical DSL JSON" value={compiledJson} />
              </TabsContent>
              <TabsContent value="history" className="m-0 min-w-0 max-w-full">
                <div className="grid gap-3">
                  {strategy.versions.map((version) => (
                    <Card className="bg-muted/25" key={version.id}>
                      <CardContent className="flex flex-col gap-2 pt-6 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-medium">Version {version.versionNumber}</p>
                          <p className="break-all text-sm text-muted-foreground">{version.strategyHash}</p>
                        </div>
                        <div className="flex flex-wrap gap-2 sm:justify-end">
                          <Badge variant="outline">{version.dslVersion}</Badge>
                          <Badge variant="secondary">{formatDateTime(version.createdAt)}</Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      </div>
    </section>
  )
}

function SummaryTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Card className="bg-muted/25">
      <CardContent className="grid gap-2 pt-6">
        <span className="text-xs font-medium uppercase tracking-[0.22em] text-muted-foreground">{label}</span>
        <strong className="break-words text-base font-semibold">{value}</strong>
      </CardContent>
    </Card>
  )
}

function BranchCard({
  label,
  protocolId,
  targetAssetId,
  type,
}: {
  label: string
  protocolId: string
  targetAssetId: string
  type: string
}) {
  return (
    <Card className="bg-muted/25">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-lg">{type}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          {protocolId} → {targetAssetId}
        </p>
      </CardContent>
    </Card>
  )
}
