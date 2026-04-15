import { Link, useSearchParams } from 'react-router-dom'

import { useExecutionProposals } from '../../api/hooks'
import { formatDateTime, formatStatusLabel } from '../../lib/format'

const statusOptions = [
  '',
  'pending',
  'prepared',
  'awaiting_user_signature',
  'submitted',
  'confirmed',
  'failed',
  'cancelled',
] as const

export function ProposalsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const status = searchParams.get('status') ?? ''
  const normalizedStatus =
    status !== '' && statusOptions.includes(status as (typeof statusOptions)[number])
      ? (status as Exclude<(typeof statusOptions)[number], ''>)
      : undefined
  const proposalsQuery = useExecutionProposals({ status: normalizedStatus })
  const proposals = proposalsQuery.data ?? []

  return (
    <section className="page-section">
      <div className="page-header">
        <p className="eyebrow">Execution proposals</p>
        <h1>Operator review queue</h1>
        <p className="page-copy">The keeper can create proposals. Approval is intentionally still manual and explicit.</p>
      </div>

      <section className="panel">
        <div className="toolbar">
          <label className="field toolbar-field">
            <span>Status filter</span>
            <select
              value={status}
              onChange={(event) => {
                const nextParams = new URLSearchParams(searchParams)
                if (event.target.value) {
                  nextParams.set('status', event.target.value)
                } else {
                  nextParams.delete('status')
                }
                setSearchParams(nextParams)
              }}
            >
              {statusOptions.map((option) => (
                <option key={option || 'all'} value={option}>
                  {option ? formatStatusLabel(option) : 'All statuses'}
                </option>
              ))}
            </select>
          </label>
        </div>

        {proposalsQuery.isLoading ? (
          <p>Loading proposal queue...</p>
        ) : proposals.length === 0 ? (
          <div className="empty-panel" data-testid="proposal-empty-state">
            <h3>No execution proposals yet</h3>
            <p>Active strategies plus fresh inputs are required before the keeper can produce review items.</p>
          </div>
        ) : (
          <div className="list-table">
            {proposals.map((proposal) => (
              <Link className="table-row" key={proposal.id} to={`/execution-proposals/${proposal.id}`}>
                <div>
                  <h3>{proposal.reason}</h3>
                  <p>
                    Strategy {proposal.strategyId} · Branch {proposal.branchTaken}
                  </p>
                </div>
                <div className="table-cell">
                  <span className={`status-badge status-${proposal.status}`}>{formatStatusLabel(proposal.status)}</span>
                </div>
                <div className="table-cell">
                  <strong>{proposal.intendedActions[0]?.type}</strong>
                  <span>{proposal.intendedActions[0]?.protocolId}</span>
                </div>
                <div className="table-cell">
                  <span>{proposal.triggerSnapshot.observedValue}</span>
                  <span>{formatDateTime(proposal.proposedAt)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </section>
  )
}
