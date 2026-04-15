import { Link } from 'react-router-dom'

import { useExecutionProposals, useStrategies } from '../../api/hooks'
import { formatDateTime, formatStatusLabel } from '../../lib/format'

export function DashboardPage() {
  const strategiesQuery = useStrategies()
  const proposalsQuery = useExecutionProposals()

  const strategies = strategiesQuery.data ?? []
  const proposals = proposalsQuery.data ?? []
  const activeStrategies = strategies.filter((strategy) => strategy.status === 'active').length
  const pendingProposals = proposals.filter((proposal) => proposal.status === 'pending_approval').length

  return (
    <section className="page-section">
      <div className="page-header page-header-hero">
        <p className="eyebrow">Operations overview</p>
        <h1>One place to review strategies, proposals, and guardrails</h1>
        <p className="page-copy">
          This MVP keeps the shape intentionally narrow: one trigger, one IF/ELSE, one source asset, and only
          assisted execution proposals.
        </p>
      </div>

      <div className="metric-grid">
        <article className="metric-card">
          <p className="metric-label">Strategies</p>
          <strong>{strategies.length}</strong>
          <span>{activeStrategies} active</span>
        </article>
        <article className="metric-card">
          <p className="metric-label">Execution proposals</p>
          <strong>{proposals.length}</strong>
          <span>{pendingProposals} awaiting review</span>
        </article>
        <article className="metric-card">
          <p className="metric-label">Guardrail posture</p>
          <strong>Explicit</strong>
          <span>Cooldown, slippage, min balance, max position size</span>
        </article>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Recent strategies</p>
              <h3>Builder outputs</h3>
            </div>
            <Link className="text-link" to="/strategies/new">
              New strategy
            </Link>
          </div>

          {strategiesQuery.isLoading ? (
            <p>Loading strategies...</p>
          ) : strategies.length === 0 ? (
            <div className="empty-panel">
              <h3>No strategies yet</h3>
              <p>Create the first constrained rule and inspect its compiled DSL before saving it.</p>
              <Link className="primary-button" to="/strategies/new">
                Create strategy
              </Link>
            </div>
          ) : (
            <div className="stack-list">
              {strategies.slice(0, 4).map((strategy) => (
                <Link className="stack-card" key={strategy.id} to={`/strategies/${strategy.id}`}>
                  <div>
                    <h4>{strategy.name}</h4>
                    <p>{strategy.description ?? 'No description supplied.'}</p>
                  </div>
                  <div className="stack-meta">
                    <span className={`status-badge status-${strategy.status}`}>{formatStatusLabel(strategy.status)}</span>
                    <span>{formatDateTime(strategy.updatedAt)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Proposal inbox</p>
              <h3>Review queue</h3>
            </div>
            <Link className="text-link" to="/execution-proposals">
              Open proposals
            </Link>
          </div>

          {proposalsQuery.isLoading ? (
            <p>Loading proposals...</p>
          ) : proposals.length === 0 ? (
            <div className="empty-panel">
              <h3>No proposals recorded</h3>
              <p>The keeper will start filling this queue once active strategies evaluate against fresh inputs.</p>
            </div>
          ) : (
            <div className="stack-list">
              {proposals.slice(0, 4).map((proposal) => (
                <Link className="stack-card" key={proposal.id} to={`/execution-proposals/${proposal.id}`}>
                  <div>
                    <h4>{proposal.reason}</h4>
                    <p>
                      Branch {proposal.branchTaken} · {proposal.intendedActions[0]?.type}
                    </p>
                  </div>
                  <div className="stack-meta">
                    <span className={`status-badge status-${proposal.status}`}>{formatStatusLabel(proposal.status)}</span>
                    <span>{formatDateTime(proposal.proposedAt)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </section>
  )
}
