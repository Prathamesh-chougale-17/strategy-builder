import { Navigate, createBrowserRouter } from 'react-router-dom'

import { AppShell } from '../components/AppShell'
import { DashboardPage } from '../features/dashboard/DashboardPage'
import { ProposalDetailPage } from '../features/proposals/ProposalDetailPage'
import { ProposalsPage } from '../features/proposals/ProposalsPage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { StrategyDetailPage } from '../features/strategies/StrategyDetailPage'
import { StrategiesPage } from '../features/strategies/StrategiesPage'
import { StrategyEditorPage } from '../features/strategy-builder/StrategyEditorPage'

function NotFoundPage() {
  return (
    <section className="page-section">
      <div className="page-header">
        <p className="eyebrow">Route missing</p>
        <h1>That page is not part of the MVP workspace.</h1>
        <p className="page-copy">Use the left navigation to get back to strategies, proposals, or settings.</p>
      </div>
    </section>
  )
}

export function createAppRouter() {
  return createBrowserRouter([
    {
      path: '/',
      element: <AppShell />,
      children: [
        {
          index: true,
          element: <DashboardPage />,
        },
        {
          path: 'strategies',
          children: [
            {
              index: true,
              element: <StrategiesPage />,
            },
            {
              path: 'new',
              element: <StrategyEditorPage mode="create" />,
            },
            {
              path: ':strategyId',
              element: <StrategyDetailPage />,
            },
            {
              path: ':strategyId/edit',
              element: <StrategyEditorPage mode="edit" />,
            },
          ],
        },
        {
          path: 'execution-proposals',
          children: [
            {
              index: true,
              element: <ProposalsPage />,
            },
            {
              path: ':proposalId',
              element: <ProposalDetailPage />,
            },
          ],
        },
        {
          path: 'settings',
          element: <SettingsPage />,
        },
        {
          path: 'dashboard',
          element: <Navigate to="/" replace />,
        },
        {
          path: '*',
          element: <NotFoundPage />,
        },
      ],
    },
  ])
}
