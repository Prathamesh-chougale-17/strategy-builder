import { useWallet } from '@txnlab/use-wallet-react'

declare global {
  interface Window {
    __APP_E2E_WALLET__?: {
      activeAddress: string
      providerName?: string
    }
  }
}

export interface AppWalletState {
  activeAddress?: string
  isConnected: boolean
  providerName?: string
}

export function useAppWallet(): AppWalletState {
  const wallet = useWallet()
  const e2eWalletEnabled = import.meta.env.VITE_ENABLE_E2E_WALLET === 'true'
  const e2eWallet = e2eWalletEnabled ? window.__APP_E2E_WALLET__ : undefined

  if (e2eWallet?.activeAddress) {
    return {
      activeAddress: e2eWallet.activeAddress,
      isConnected: true,
      providerName: e2eWallet.providerName ?? 'E2E Wallet',
    }
  }

  return {
    activeAddress: wallet.activeAddress ?? undefined,
    isConnected: Boolean(wallet.activeAddress),
    providerName: wallet.wallets?.find((candidate) => candidate.isActive)?.metadata.name,
  }
}
