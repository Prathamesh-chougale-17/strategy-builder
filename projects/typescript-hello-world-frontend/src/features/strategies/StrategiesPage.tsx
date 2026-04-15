import { useSearchParams } from 'react-router-dom'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

import { useStrategies } from '../../api/hooks'
import { ActionLink } from '../../components/ActionLink'
import { LoadingState } from '../../components/LoadingState'
import { PageHeader } from '../../components/PageHeader'
import { SelectField } from '../../components/SelectField'
import { StatusBadge } from '../../components/StatusBadge'
import { WorkspaceEmpty } from '../../components/WorkspaceEmpty'
import { formatDateTime, formatStatusLabel, truncateMiddle } from '../../lib/format'

const statusOptions = ['all', 'active', 'draft', 'paused', 'archived'] as const

export function StrategiesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const status = searchParams.get('status') ?? ''
  const selectedStatus = statusOptions.includes(status as (typeof statusOptions)[number])
    ? (status as (typeof statusOptions)[number])
    : 'all'
  const strategiesQuery = useStrategies(selectedStatus === 'all' ? undefined : selectedStatus)
  const strategies = strategiesQuery.data ?? []

  return (
    <section className="grid gap-6">
      <PageHeader
        actions={<ActionLink to="/strategies/new">Create strategy</ActionLink>}
        description="Each strategy stores an immutable version history and a single current definition."
        eyebrow="Strategy list"
        title="Constrained automation rules"
      />

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Strategy inventory</CardTitle>
          <Field className="w-full sm:w-56">
            <FieldLabel htmlFor="strategy-status-filter">Status filter</FieldLabel>
            <SelectField
              id="strategy-status-filter"
              onChange={(nextStatus) => {
                const nextParams = new URLSearchParams(searchParams)
                if (nextStatus === 'all') {
                  nextParams.delete('status')
                } else {
                  nextParams.set('status', nextStatus)
                }
                setSearchParams(nextParams)
              }}
              options={statusOptions.map((option) => ({
                label: option === 'all' ? 'All statuses' : formatStatusLabel(option),
                value: option,
              }))}
              value={selectedStatus}
            />
          </Field>
        </CardHeader>
        <CardContent>
          {strategiesQuery.isLoading ? (
            <LoadingState rows={4} />
          ) : strategies.length === 0 ? (
            <WorkspaceEmpty
              action={<ActionLink to="/strategies/new">Create strategy</ActionLink>}
              description="Change the status filter or create a new strategy from the constrained builder."
              title="No strategies match this filter"
            />
          ) : (
            <div className="overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Strategy</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Asset</TableHead>
                    <TableHead className="text-right">Owner / Updated</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {strategies.map((strategy) => (
                    <TableRow key={strategy.id}>
                      <TableCell>
                        <ActionLink className="h-auto p-0 text-left" to={`/strategies/${strategy.id}`} variant="link">
                          <span className="grid gap-1">
                            <span>{strategy.name}</span>
                            <span className="text-sm font-normal text-muted-foreground">
                              {strategy.description ?? 'No description supplied.'}
                            </span>
                          </span>
                        </ActionLink>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={strategy.status} />
                      </TableCell>
                      <TableCell>
                        <div className="grid gap-1">
                          <span className="font-medium">{strategy.sourceAssetId.toUpperCase()}</span>
                          <span className="text-sm text-muted-foreground">Version {strategy.currentVersionNumber}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="grid gap-1">
                          <span>{truncateMiddle(strategy.owner.walletAddress)}</span>
                          <span className="text-sm text-muted-foreground">{formatDateTime(strategy.updatedAt)}</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
