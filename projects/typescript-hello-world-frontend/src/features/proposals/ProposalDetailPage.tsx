import type { ReactNode } from 'react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

import {
  useCancelExecutionSignature,
  useExecutionProposal,
  usePrepareExecutionProposal,
  useSubmitExecutionProposal,
} from '../../api/hooks'
import type { PreparedExecutionDto } from '../../api/schemas'
import { ConnectionGate } from '../../components/ConnectionGate'
import { LoadingState } from '../../components/LoadingState'
import { PageHeader } from '../../components/PageHeader'
import { StatusBadge } from '../../components/StatusBadge'
import { useAppWallet } from '../../hooks/useAppWallet'
import { formatCheckLabel, formatDateTime } from '../../lib/format'
import { executePreparedExecution } from './executePreparedExecution'

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Execution approval did not complete'
}

export function ProposalDetailPage() {
  const { proposalId = '' } = useParams()
  const wallet = useAppWallet()
  const proposalQuery = useExecutionProposal(proposalId)
  const prepareMutation = usePrepareExecutionProposal(proposalId)
  const submitMutation = useSubmitExecutionProposal(proposalId)
  const cancelMutation = useCancelExecutionSignature(proposalId)
  const [approvalError, setApprovalError] = useState<string | null>(null)
  const [preparedExecution, setPreparedExecution] = useState<PreparedExecutionDto | null>(null)

  if (proposalQuery.isLoading) {
    return <LoadingState rows={4} />
  }

  if (proposalQuery.isError || !proposalQuery.data) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Unable to load proposal</AlertTitle>
        <AlertDescription>The selected proposal could not be loaded.</AlertDescription>
      </Alert>
    )
  }

  const proposal = proposalQuery.data
  const canApprove = wallet.isConnected && ['pending', 'prepared', 'awaiting_user_signature'].includes(proposal.status)
  const approvalIsBusy = prepareMutation.isPending || submitMutation.isPending || cancelMutation.isPending

  async function handlePrepareAndSign() {
    if (!wallet.activeAddress) {
      setApprovalError('Connect a wallet before preparing an execution proposal')
      return
    }

    setApprovalError(null)
    const prepared = await prepareMutation.mutateAsync({
      idempotencyKey: `ui:${proposal.id}:${wallet.activeAddress}`,
      walletAddress: wallet.activeAddress,
    })
    setPreparedExecution(prepared)

    let signedResult: Awaited<ReturnType<typeof executePreparedExecution>>
    try {
      signedResult = await executePreparedExecution(prepared, wallet)
    } catch (error) {
      const message = getErrorMessage(error)
      await cancelMutation.mutateAsync({
        attemptId: prepared.attempt.id,
        reason: message,
      })
      throw error
    }

    await submitMutation.mutateAsync({
      attemptId: prepared.attempt.id,
      ...(signedResult.confirmationRound !== undefined ? { confirmationRound: signedResult.confirmationRound } : {}),
      idempotencyKey: prepared.idempotencyKey,
      ...(signedResult.signedPayload !== undefined ? { signedPayload: signedResult.signedPayload } : {}),
      transactionIds: signedResult.transactionIds,
    })
  }

  async function handleApprovalClick() {
    try {
      await handlePrepareAndSign()
    } catch (error) {
      setApprovalError(getErrorMessage(error))
    }
  }

  return (
    <section className="grid gap-6">
      <PageHeader
        description="Review the trigger snapshot, intended action, and preflight checks before any operator approval happens."
        eyebrow="Proposal detail"
        title={proposal.reason}
      />

      {!wallet.isConnected ? (
        <ConnectionGate
          body="Approval remains a manual operator step. Connect a wallet to enter review mode."
          title="Connect a wallet to review approval actions"
        />
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.85fr)]">
        <Card>
          <CardHeader>
            <CardDescription>Execution proposal</CardDescription>
            <CardTitle>Review before signing</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <SummaryTile label="Status" value={<StatusBadge status={proposal.status} />} />
              <SummaryTile label="Strategy" value={proposal.strategyId} />
              <SummaryTile label="Branch chosen" value={proposal.branchTaken} />
              <SummaryTile label="Proposed at" value={formatDateTime(proposal.proposedAt)} />
            </div>

            <Card className="bg-muted/25">
              <CardHeader>
                <CardDescription>Trigger snapshot</CardDescription>
                <CardTitle className="text-xl">
                  {proposal.triggerSnapshot.metricId} observed {proposal.triggerSnapshot.observedValue}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Threshold {proposal.triggerSnapshot.operator} {proposal.triggerSnapshot.threshold} at{' '}
                  {formatDateTime(proposal.triggerSnapshot.observedAt)}
                </p>
              </CardContent>
            </Card>

            <div className="grid gap-3">
              {proposal.intendedActions.map((action, index) => (
                <Card className="bg-muted/25" key={`${action.protocolId}-${index}`}>
                  <CardContent className="flex flex-col gap-2 pt-6 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium">{action.type}</p>
                      <p className="text-sm text-muted-foreground">
                        {action.protocolId} · {action.targetAssetId}
                      </p>
                    </div>
                    <Badge variant="outline">Adapter intent</Badge>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="border-primary/20 bg-primary/5">
              <CardHeader>
                <CardDescription>Approval flow</CardDescription>
                <CardTitle>Assisted execution only</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                <p className="text-sm text-muted-foreground">
                  The backend prepares the adapter intent, then your wallet signs the typed contract call. Nothing
                  executes autonomously.
                </p>
                <Button
                  data-testid="approve-proposal-button"
                  disabled={!canApprove || approvalIsBusy}
                  onClick={() => {
                    void handleApprovalClick()
                  }}
                  type="button"
                >
                  {approvalIsBusy ? 'Preparing execution...' : 'Prepare and sign with wallet'}
                </Button>
                {!canApprove ? <p className="text-sm text-muted-foreground">Only pending or prepared proposals can be approved.</p> : null}
                {approvalError ? (
                  <Alert data-testid="proposal-approval-error" variant="destructive">
                    <AlertTitle>Approval did not complete</AlertTitle>
                    <AlertDescription>{approvalError}</AlertDescription>
                  </Alert>
                ) : null}
                {submitMutation.isSuccess ? (
                  <Alert className="border-primary/20 bg-primary/5" data-testid="proposal-approval-success">
                    <AlertTitle>Signed transaction result recorded</AlertTitle>
                    <AlertDescription>The backend audit trail has been updated.</AlertDescription>
                  </Alert>
                ) : null}
              </CardContent>
            </Card>
          </CardContent>
        </Card>

        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardDescription>Preflight</CardDescription>
              <CardTitle>Guardrail checks</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              {proposal.preflight.checks.map((check, index) => (
                <Card className="bg-muted/25" key={`${check.code}-${index}`}>
                  <CardContent className="flex flex-col gap-2 pt-6 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-medium">{formatCheckLabel(check.code)}</p>
                      <p className="text-sm text-muted-foreground">{check.message}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 sm:justify-end">
                      <StatusBadge status={check.status} />
                      <Badge variant="outline">{check.actualValue ?? check.expectedValue ?? 'No numeric payload'}</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Quote & state</CardDescription>
              <CardTitle>Snapshot detail</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <SummaryTile label="Evaluated at" value={formatDateTime(proposal.preflight.evaluatedAt)} />
              <SummaryTile label="Protocol state" value={proposal.preflight.protocolState?.status ?? 'Unavailable'} />
              <SummaryTile label="Quote protocol" value={proposal.quoteSnapshot?.protocolId ?? proposal.preflight.quote?.protocolId ?? 'Unavailable'} />
              <SummaryTile
                label="Quote captured"
                value={formatDateTime(proposal.quoteSnapshot?.quotedAt ?? proposal.preflight.quote?.quotedAt ?? undefined)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Guardrails</CardDescription>
              <CardTitle>Shown before signing</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <SummaryTile label="Max slippage" value={`${proposal.guardrails.maxSlippageBps} bps`} />
              <SummaryTile label="Cooldown" value={`${proposal.guardrails.cooldownSeconds}s`} />
              <SummaryTile label="Minimum balance" value={proposal.guardrails.minBalance} />
              <SummaryTile label="Max position" value={proposal.guardrails.maxPositionSize} />
            </CardContent>
          </Card>

          {preparedExecution ? (
            <Card data-testid="prepared-execution-summary">
              <CardHeader>
                <CardDescription>Prepared intent</CardDescription>
                <CardTitle>Backend-calculated signing payload</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                <SummaryTile label="Attempt" value={preparedExecution.attempt.id} />
                <SummaryTile label="Adapter intent" value={preparedExecution.protocolIntent.summary} />
                <Separator />
                <SummaryTile label="Typed client" value={preparedExecution.contractCall.typedClient} />
                <SummaryTile label="Contract method" value={preparedExecution.contractCall.method} />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </section>
  )
}

function SummaryTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Card className="bg-muted/25 shadow-none">
      <CardContent className="grid gap-2 pt-6">
        <span className="text-xs font-medium uppercase tracking-[0.22em] text-muted-foreground">{label}</span>
        <strong className="break-words text-base font-semibold">{value}</strong>
      </CardContent>
    </Card>
  )
}
