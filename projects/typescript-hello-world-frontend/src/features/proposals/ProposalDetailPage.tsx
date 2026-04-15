import { useParams } from 'react-router-dom'

import { useExecutionProposal } from '../../api/hooks'
import { ConnectionGate } from '../../components/ConnectionGate'
import { useAppWallet } from '../../hooks/useAppWallet'
import { formatCheckLabel, formatDateTime, formatStatusLabel } from '../../lib/format'

export function ProposalDetailPage() {
  const { proposalId = '' } = useParams()
  const wallet = useAppWallet()
  const proposalQuery = useExecutionProposal(proposalId)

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
            <h3>Approval endpoint not available yet</h3>
            <p>The UI exposes this review surface now, but final approval submission remains intentionally disabled.</p>
            <button className="secondary-button" disabled type="button">
              Approval API endpoint not available yet
            </button>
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
        </section>
      </div>
    </section>
  )
}
