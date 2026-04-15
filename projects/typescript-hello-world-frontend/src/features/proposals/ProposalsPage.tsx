import { useSearchParams } from 'react-router-dom'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

import { useExecutionProposals } from '../../api/hooks'
import { ActionLink } from '../../components/ActionLink'
import { LoadingState } from '../../components/LoadingState'
import { PageHeader } from '../../components/PageHeader'
import { SelectField } from '../../components/SelectField'
import { StatusBadge } from '../../components/StatusBadge'
import { WorkspaceEmpty } from '../../components/WorkspaceEmpty'
import { formatDateTime, formatStatusLabel } from '../../lib/format'

const statusOptions = [
  'all',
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
  const selectedStatus = statusOptions.includes(status as (typeof statusOptions)[number])
    ? (status as (typeof statusOptions)[number])
    : 'all'
  const normalizedStatus = selectedStatus === 'all' ? undefined : selectedStatus
  const proposalsQuery = useExecutionProposals({ status: normalizedStatus })
  const proposals = proposalsQuery.data ?? []

  return (
    <section className="grid gap-6">
      <PageHeader
        description="The keeper can create proposals. Approval is intentionally manual and explicit."
        eyebrow="Execution proposals"
        title="Operator review queue"
      />

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Proposal inbox</CardTitle>
          <Field className="w-full sm:w-64">
            <FieldLabel htmlFor="proposal-status-filter">Status filter</FieldLabel>
            <SelectField
              id="proposal-status-filter"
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
          {proposalsQuery.isLoading ? (
            <LoadingState rows={4} />
          ) : proposals.length === 0 ? (
            <WorkspaceEmpty
              description="Active strategies plus fresh inputs are required before the keeper can produce review items."
              testId="proposal-empty-state"
              title="No execution proposals yet"
            />
          ) : (
            <div className="overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Proposal</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Observed value</TableHead>
                    <TableHead className="text-right">Proposed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {proposals.map((proposal) => (
                    <TableRow key={proposal.id}>
                      <TableCell>
                        <ActionLink className="h-auto p-0 text-left" to={`/execution-proposals/${proposal.id}`} variant="link">
                          <span className="grid gap-2">
                            <span className="font-medium">{proposal.reason}</span>
                            <span className="flex flex-wrap items-center gap-2 text-sm font-normal text-muted-foreground">
                              <StatusBadge status={proposal.status} />
                              Strategy {proposal.strategyId} · Branch {proposal.branchTaken}
                            </span>
                          </span>
                        </ActionLink>
                      </TableCell>
                      <TableCell>
                        <div className="grid gap-1">
                          <span className="font-medium">{proposal.intendedActions[0]?.type}</span>
                          <span className="text-sm text-muted-foreground">{proposal.intendedActions[0]?.protocolId}</span>
                        </div>
                      </TableCell>
                      <TableCell>{proposal.triggerSnapshot.observedValue}</TableCell>
                      <TableCell className="text-right">{formatDateTime(proposal.proposedAt)}</TableCell>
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
