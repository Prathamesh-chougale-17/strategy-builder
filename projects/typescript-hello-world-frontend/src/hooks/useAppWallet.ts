import { useWallet } from '@txnlab/use-wallet-react'
import type { Algodv2, TransactionSigner } from 'algosdk'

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
  algodClient?: Algodv2
  isConnected: boolean
  providerName?: string
  transactionSigner?: TransactionSigner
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
    algodClient: wallet.algodClient,
    isConnected: Boolean(wallet.activeAddress),
    providerName: wallet.wallets?.find((candidate) => candidate.isActive)?.metadata.name,
    transactionSigner: wallet.transactionSigner,
  }
}
