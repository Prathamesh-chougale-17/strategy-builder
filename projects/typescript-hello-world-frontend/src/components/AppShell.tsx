import { createContext, useContext, useMemo, useState, type ComponentType, type PropsWithChildren } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { LayoutDashboard, ListChecks, Settings, ShieldCheck, WalletCards } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

import { useAppWallet } from '../hooks/useAppWallet'
import { truncateMiddle } from '../lib/format'
import ConnectWallet from './ConnectWallet'
import { ThemeToggle } from './ThemeToggle'

interface ShellActionsContextValue {
  openWalletModal: () => void
}

export const ShellActionsContext = createContext<ShellActionsContextValue | null>(null)

interface NavigationItem {
  to: string
  label: string
  end?: boolean
  icon: ComponentType<{ className?: string }>
}

const navigationItems: NavigationItem[] = [
  { to: '/', label: 'Dashboard', end: true, icon: LayoutDashboard },
  { to: '/strategies', label: 'Strategies', icon: ListChecks },
  { to: '/execution-proposals', label: 'Proposals', icon: ShieldCheck },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function ShellActionsProvider({ children, openWalletModal }: PropsWithChildren<{ openWalletModal: () => void }>) {
  const value = useMemo(() => ({ openWalletModal }), [openWalletModal])
  return <ShellActionsContext.Provider value={value}>{children}</ShellActionsContext.Provider>
}

export function useShellActions(): ShellActionsContextValue {
  const value = useContext(ShellActionsContext)

  if (!value) {
    throw new Error('useShellActions must be used inside AppShell')
  }

  return value
}

export function AppShell() {
  const [walletModalOpen, setWalletModalOpen] = useState(false)
  const wallet = useAppWallet()

  return (
    <ShellActionsProvider openWalletModal={() => setWalletModalOpen(true)}>
      <div className="app-surface min-h-screen text-foreground lg:grid lg:grid-cols-[280px_1fr]">
        <aside className="flex flex-col gap-6 border-r border-sidebar-border bg-sidebar/95 p-5 text-sidebar-foreground shadow-xl lg:min-h-screen">
          <div className="rounded-2xl border border-sidebar-border bg-sidebar-accent/50 p-4">
            <Badge className="mb-4" variant="secondary">
              Assisted execution
            </Badge>
            <h1 className="font-heading text-3xl font-semibold tracking-tight">Strategy Builder</h1>
            <p className="mt-3 text-sm leading-6 text-sidebar-foreground/70">
              One trigger, one IF/ELSE branch, and visible review before funds move.
            </p>
          </div>

          <nav className="grid gap-2" aria-label="Primary">
            {navigationItems.map((item) => (
              <NavLink
                key={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/75 transition hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                    isActive && 'bg-sidebar-primary text-sidebar-primary-foreground shadow-sm',
                  )
                }
                end={item.end}
                to={item.to}
              >
                <item.icon />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-auto rounded-2xl border border-sidebar-border bg-sidebar-accent/40 p-4 text-sm leading-6 text-sidebar-foreground/70">
            No autonomous vault execution. Proposals stay inspectable, cancellable, and operator-approved.
          </div>
        </aside>

        <main className="flex min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8">
          <header className="flex flex-col gap-4 rounded-2xl border bg-card/80 p-4 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Badge variant="outline">MVP control room</Badge>
              <h2 className="mt-2 font-heading text-2xl font-semibold tracking-tight">
                Safe, constrained DeFi automation on Algorand
              </h2>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <ThemeToggle />
              {wallet.isConnected ? (
                <Button onClick={() => setWalletModalOpen(true)} type="button" variant="outline">
                  <WalletCards data-icon="inline-start" />
                  {truncateMiddle(wallet.activeAddress ?? '')}
                </Button>
              ) : (
                <Button onClick={() => setWalletModalOpen(true)} type="button">
                  <WalletCards data-icon="inline-start" />
                  Connect wallet
                </Button>
              )}
            </div>
          </header>

          <Separator className="hidden lg:block" />
          <Outlet />
        </main>
      </div>

      <ConnectWallet closeModal={() => setWalletModalOpen(false)} openModal={walletModalOpen} />
    </ShellActionsProvider>
  )
}
