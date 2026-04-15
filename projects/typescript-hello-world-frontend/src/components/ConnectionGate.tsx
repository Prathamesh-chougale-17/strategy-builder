import { useShellActions } from './AppShell'

interface ConnectionGateProps {
  title: string
  body: string
}

export function ConnectionGate({ title, body }: ConnectionGateProps) {
  const { openWalletModal } = useShellActions()

  return (
    <section className="empty-panel" data-testid="wallet-connection-gate">
      <p className="eyebrow">Wallet required</p>
      <h3>{title}</h3>
      <p>{body}</p>
      <button className="primary-button" onClick={openWalletModal} type="button">
        Connect wallet
      </button>
    </section>
  )
}
