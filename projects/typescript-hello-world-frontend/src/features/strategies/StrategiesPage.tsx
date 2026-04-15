import { Link, useSearchParams } from 'react-router-dom'

import { useStrategies } from '../../api/hooks'
import { formatDateTime, formatStatusLabel, truncateMiddle } from '../../lib/format'

const statusOptions = ['', 'active', 'draft', 'paused', 'archived'] as const

export function StrategiesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const status = searchParams.get('status') ?? ''
  const strategiesQuery = useStrategies(status || undefined)
  const strategies = strategiesQuery.data ?? []

  return (
    <section className="page-section">
      <div className="page-header with-actions">
        <div>
          <p className="eyebrow">Strategy list</p>
          <h1>Constrained automation rules</h1>
          <p className="page-copy">Each strategy stores an immutable version history and a single current definition.</p>
        </div>
        <Link className="primary-button" to="/strategies/new">
          Create strategy
        </Link>
      </div>

      <section className="panel">
        <div className="toolbar">
          <label className="field toolbar-field">
            <span>Status filter</span>
            <select
              value={status}
              onChange={(event) => {
                const nextStatus = event.target.value
                const nextParams = new URLSearchParams(searchParams)
                if (nextStatus) {
                  nextParams.set('status', nextStatus)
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

        {strategiesQuery.isLoading ? (
          <p>Loading strategy inventory...</p>
        ) : strategies.length === 0 ? (
          <div className="empty-panel">
            <h3>No strategies match this filter</h3>
            <p>Change the status filter or create a new strategy from the constrained builder.</p>
          </div>
        ) : (
          <div className="list-table">
            {strategies.map((strategy) => (
              <Link className="table-row" key={strategy.id} to={`/strategies/${strategy.id}`}>
                <div>
                  <h3>{strategy.name}</h3>
                  <p>{strategy.description ?? 'No description supplied.'}</p>
                </div>
                <div className="table-cell">
                  <span className={`status-badge status-${strategy.status}`}>{formatStatusLabel(strategy.status)}</span>
                </div>
                <div className="table-cell">
                  <strong>{strategy.sourceAssetId.toUpperCase()}</strong>
                  <span>Version {strategy.currentVersionNumber}</span>
                </div>
                <div className="table-cell">
                  <span>{truncateMiddle(strategy.owner.walletAddress)}</span>
                  <span>{formatDateTime(strategy.updatedAt)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </section>
  )
}
