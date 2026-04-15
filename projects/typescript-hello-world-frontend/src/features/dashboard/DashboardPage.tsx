import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

import { useExecutionProposals, useStrategies } from '../../api/hooks'
import { ActionLink } from '../../components/ActionLink'
import { LoadingState } from '../../components/LoadingState'
import { MetricCard } from '../../components/MetricCard'
import { PageHeader } from '../../components/PageHeader'
import { StatusBadge } from '../../components/StatusBadge'
import { WorkspaceEmpty } from '../../components/WorkspaceEmpty'
import { formatDateTime } from '../../lib/format'

export function DashboardPage() {
  const strategiesQuery = useStrategies()
  const proposalsQuery = useExecutionProposals()

  const strategies = strategiesQuery.data ?? []
  const proposals = proposalsQuery.data ?? []
  const activeStrategies = strategies.filter((strategy) => strategy.status === 'active').length
  const pendingProposals = proposals.filter((proposal) => proposal.status === 'pending').length

  return (
    <section className="grid gap-6">
      <PageHeader
        description="The MVP stays narrow by design: one trigger, one IF/ELSE branch, one source asset, and manual review for every execution proposal."
        eyebrow="Operations overview"
        title="Review strategies, proposals, and guardrails from one control room"
        actions={<ActionLink to="/strategies/new">New strategy</ActionLink>}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard badge={`${activeStrategies} active`} description="Constrained builder outputs with immutable versions." label="Strategies" value={strategies.length} />
        <MetricCard
          badge={`${pendingProposals} pending`}
          description="Keeper-created review items, never autonomous execution."
          label="Execution proposals"
          value={proposals.length}
        />
        <MetricCard
          badge="Visible"
          description="Cooldown, slippage, minimum balance, and max position size."
          label="Guardrails"
          value="Explicit"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardDescription>Recent strategies</CardDescription>
              <CardTitle>Builder outputs</CardTitle>
            </div>
            <ActionLink size="sm" to="/strategies" variant="outline">
              View all
            </ActionLink>
          </CardHeader>
          <CardContent>
            {strategiesQuery.isLoading ? (
              <LoadingState rows={3} />
            ) : strategies.length === 0 ? (
              <WorkspaceEmpty
                action={<ActionLink to="/strategies/new">Create strategy</ActionLink>}
                description="Create the first constrained rule and inspect its compiled DSL before saving it."
                title="No strategies yet"
              />
            ) : (
              <div className="grid gap-3">
                {strategies.slice(0, 4).map((strategy) => (
                  <ActionLink
                    className="h-auto justify-between rounded-xl border bg-muted/25 p-4 text-left font-normal"
                    key={strategy.id}
                    to={`/strategies/${strategy.id}`}
                    variant="ghost"
                  >
                    <span className="grid gap-1">
                      <span className="font-medium">{strategy.name}</span>
                      <span className="text-sm text-muted-foreground">{strategy.description ?? 'No description supplied.'}</span>
                    </span>
                    <span className="grid justify-items-end gap-2 text-sm text-muted-foreground">
                      <StatusBadge status={strategy.status} />
                      {formatDateTime(strategy.updatedAt)}
                    </span>
                  </ActionLink>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardDescription>Proposal inbox</CardDescription>
              <CardTitle>Review queue</CardTitle>
            </div>
            <ActionLink size="sm" to="/execution-proposals" variant="outline">
              Open queue
            </ActionLink>
          </CardHeader>
          <CardContent>
            {proposalsQuery.isLoading ? (
              <LoadingState rows={3} />
            ) : proposals.length === 0 ? (
              <WorkspaceEmpty
                description="The keeper will start filling this queue once active strategies evaluate against fresh inputs."
                title="No proposals recorded"
              />
            ) : (
              <div className="grid gap-3">
                {proposals.slice(0, 4).map((proposal) => (
                  <ActionLink
                    className="h-auto justify-between rounded-xl border bg-muted/25 p-4 text-left font-normal"
                    key={proposal.id}
                    to={`/execution-proposals/${proposal.id}`}
                    variant="ghost"
                  >
                    <span className="grid gap-1">
                      <span className="font-medium">{proposal.reason}</span>
                      <span className="text-sm text-muted-foreground">
                        Branch {proposal.branchTaken} · {proposal.intendedActions[0]?.type}
                      </span>
                    </span>
                    <span className="grid justify-items-end gap-2 text-sm text-muted-foreground">
                      <StatusBadge status={proposal.status} />
                      {formatDateTime(proposal.proposedAt)}
                    </span>
                  </ActionLink>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
