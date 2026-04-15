import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react'
import { NavLink, Outlet } from 'react-router-dom'

import { useAppWallet } from '../hooks/useAppWallet'
import { truncateMiddle } from '../lib/format'
import ConnectWallet from './ConnectWallet'

interface ShellActionsContextValue {
  openWalletModal: () => void
}

export const ShellActionsContext = createContext<ShellActionsContextValue | null>(null)

interface NavigationItem {
  to: string
  label: string
  end?: boolean
}

const navigationItems: NavigationItem[] = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/strategies', label: 'Strategies' },
  { to: '/execution-proposals', label: 'Proposals' },
  { to: '/settings', label: 'Settings' },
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
      <div className="app-shell">
        <aside className="sidebar">
          <div className="brand-block">
            <p className="eyebrow">Assisted execution</p>
            <h1>Strategy Builder</h1>
            <p className="sidebar-copy">
              Build one trigger, one IF/ELSE branch, and review exactly what will be proposed before anything moves.
            </p>
          </div>

          <nav className="sidebar-nav" aria-label="Primary">
            {navigationItems.map((item) => (
              <NavLink
                key={item.to}
                className={({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`}
                end={item.end}
                to={item.to}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="sidebar-footer">
            <p className="sidebar-footnote">No autonomous vault execution. Every proposal remains visible and reviewable.</p>
          </div>
        </aside>

        <main className="workspace">
          <header className="topbar">
            <div>
              <p className="eyebrow">MVP control room</p>
              <h2>Safe, constrained DeFi automation on Algorand</h2>
            </div>

            <div className="topbar-actions">
              {wallet.isConnected ? (
                <button className="wallet-pill" onClick={() => setWalletModalOpen(true)} type="button">
                  <span className="wallet-pill-badge">Wallet</span>
                  <span>{truncateMiddle(wallet.activeAddress ?? '')}</span>
                </button>
              ) : (
                <button className="primary-button" onClick={() => setWalletModalOpen(true)} type="button">
                  Connect wallet
                </button>
              )}
            </div>
          </header>

          <Outlet />
        </main>
      </div>

      <ConnectWallet closeModal={() => setWalletModalOpen(false)} openModal={walletModalOpen} />
    </ShellActionsProvider>
  )
}
