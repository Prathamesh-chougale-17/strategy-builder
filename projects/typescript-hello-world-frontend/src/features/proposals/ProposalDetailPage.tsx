import { useState } from 'react'
import { useParams } from 'react-router-dom'

import {
  useCancelExecutionSignature,
  useExecutionProposal,
  usePrepareExecutionProposal,
  useSubmitExecutionProposal,
} from '../../api/hooks'
import type { PreparedExecutionDto } from '../../api/schemas'
import { ConnectionGate } from '../../components/ConnectionGate'
import { useAppWallet } from '../../hooks/useAppWallet'
import { formatCheckLabel, formatDateTime, formatStatusLabel } from '../../lib/format'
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
    return (
      <section className="page-section">
        <div className="panel">
          <p>Loading proposal details...</p>
        </div>
      </section>
    )
  }

  if (proposalQuery.isError || !proposalQuery.data) {
    return (
      <section className="page-section">
        <div className="panel">
          <p>Unable to load the selected proposal.</p>
        </div>
      </section>
    )
  }

  const proposal = proposalQuery.data
  const canApprove =
    wallet.isConnected && ['pending', 'prepared', 'awaiting_user_signature'].includes(proposal.status)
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
    <section className="page-section">
      <div className="page-header">
        <p className="eyebrow">Proposal detail</p>
        <h1>{proposal.reason}</h1>
        <p className="page-copy">
          Review the trigger snapshot, intended action, and preflight checks before any operator approval happens.
        </p>
      </div>

      {!wallet.isConnected ? (
        <ConnectionGate
          body="Approval remains a manual operator step. Connect a wallet to enter review mode, even though final approval is not yet implemented."
          title="Connect a wallet to review approval actions"
        />
      ) : null}

      <div className="detail-grid">
        <section className="panel">
          <div className="detail-list">
            <div>
              <span className="detail-label">Status</span>
              <strong className={`status-badge status-${proposal.status}`}>{formatStatusLabel(proposal.status)}</strong>
            </div>
            <div>
              <span className="detail-label">Strategy</span>
              <strong>{proposal.strategyId}</strong>
            </div>
            <div>
              <span className="detail-label">Branch chosen</span>
              <strong>{proposal.branchTaken}</strong>
            </div>
            <div>
              <span className="detail-label">Proposed at</span>
              <strong>{formatDateTime(proposal.proposedAt)}</strong>
            </div>
          </div>

          <div className="detail-subsection">
            <p className="eyebrow">Trigger snapshot</p>
            <h3>
              {proposal.triggerSnapshot.metricId} observed {proposal.triggerSnapshot.observedValue}
            </h3>
            <p>
              Threshold {proposal.triggerSnapshot.operator} {proposal.triggerSnapshot.threshold} at{' '}
              {formatDateTime(proposal.triggerSnapshot.observedAt)}
            </p>
          </div>

          <div className="stack-list">
            {proposal.intendedActions.map((action, index) => (
              <article className="stack-card" key={`${action.protocolId}-${index}`}>
                <div>
                  <h4>{action.type}</h4>
                  <p>
                    {action.protocolId} · {action.targetAssetId}
                  </p>
                </div>
              </article>
            ))}
          </div>

          <div className="panel-callout">
            <p className="eyebrow">Approval flow</p>
            <h3>Assisted execution only</h3>
            <p>
              The backend prepares the adapter intent, then your wallet signs the typed contract call. Nothing executes
              autonomously.
            </p>
            <button
              className="primary-button"
              data-testid="approve-proposal-button"
              disabled={!canApprove || approvalIsBusy}
              onClick={() => {
                void handleApprovalClick()
              }}
              type="button"
            >
              {approvalIsBusy ? 'Preparing execution...' : 'Prepare and sign with wallet'}
            </button>
            {!canApprove ? <p>Only pending or prepared proposals can be approved.</p> : null}
            {approvalError ? (
              <p className="form-error" data-testid="proposal-approval-error">
                {approvalError}
              </p>
            ) : null}
            {submitMutation.isSuccess ? (
              <p className="success-copy" data-testid="proposal-approval-success">
                Signed transaction result recorded.
              </p>
            ) : null}
          </div>
        </section>

        <section className="stack-panel">
          <section className="panel">
            <div className="panel-header">
              <div>
                <p className="eyebrow">Preflight</p>
                <h3>Guardrail checks</h3>
              </div>
            </div>

            <div className="stack-list">
              {proposal.preflight.checks.map((check, index) => (
                <article className="stack-card" key={`${check.code}-${index}`}>
                  <div>
                    <h4>{formatCheckLabel(check.code)}</h4>
                    <p>{check.message}</p>
                  </div>
                  <div className="stack-meta">
                    <span className={`status-badge status-${check.status}`}>{formatStatusLabel(check.status)}</span>
                    <span>{check.actualValue ?? check.expectedValue ?? 'No numeric payload'}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <p className="eyebrow">Quote & state</p>
                <h3>Snapshot detail</h3>
              </div>
            </div>
            <div className="detail-list">
              <div>
                <span className="detail-label">Evaluated at</span>
                <strong>{formatDateTime(proposal.preflight.evaluatedAt)}</strong>
              </div>
              <div>
                <span className="detail-label">Protocol state</span>
                <strong>{proposal.preflight.protocolState?.status ?? 'Unavailable'}</strong>
              </div>
              <div>
                <span className="detail-label">Quote protocol</span>
                <strong>{proposal.quoteSnapshot?.protocolId ?? proposal.preflight.quote?.protocolId ?? 'Unavailable'}</strong>
              </div>
              <div>
                <span className="detail-label">Quote captured</span>
                <strong>
                  {formatDateTime(proposal.quoteSnapshot?.quotedAt ?? proposal.preflight.quote?.quotedAt ?? undefined)}
                </strong>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <p className="eyebrow">Guardrails</p>
                <h3>Shown before signing</h3>
              </div>
            </div>
            <div className="detail-list">
              <div>
                <span className="detail-label">Max slippage</span>
                <strong>{proposal.guardrails.maxSlippageBps} bps</strong>
              </div>
              <div>
                <span className="detail-label">Cooldown</span>
                <strong>{proposal.guardrails.cooldownSeconds}s</strong>
              </div>
              <div>
                <span className="detail-label">Minimum balance</span>
                <strong>{proposal.guardrails.minBalance}</strong>
              </div>
              <div>
                <span className="detail-label">Max position</span>
                <strong>{proposal.guardrails.maxPositionSize}</strong>
              </div>
            </div>
          </section>

          {preparedExecution ? (
            <section className="panel" data-testid="prepared-execution-summary">
              <div className="panel-header">
                <div>
                  <p className="eyebrow">Prepared intent</p>
                  <h3>Backend-calculated signing payload</h3>
                </div>
              </div>
              <div className="detail-list">
                <div>
                  <span className="detail-label">Attempt</span>
                  <strong>{preparedExecution.attempt.id}</strong>
                </div>
                <div>
                  <span className="detail-label">Adapter intent</span>
                  <strong>{preparedExecution.protocolIntent.summary}</strong>
                </div>
                <div>
                  <span className="detail-label">Typed client</span>
                  <strong>{preparedExecution.contractCall.typedClient}</strong>
                </div>
                <div>
                  <span className="detail-label">Contract method</span>
                  <strong>{preparedExecution.contractCall.method}</strong>
                </div>
              </div>
            </section>
          ) : null}
        </section>
      </div>
    </section>
  )
}
