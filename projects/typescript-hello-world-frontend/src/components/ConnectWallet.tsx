import { useWallet, Wallet, WalletId } from '@txnlab/use-wallet-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'

import Account from './Account'

interface ConnectWalletInterface {
  openModal: boolean
  closeModal: () => void
}

const ConnectWallet = ({ openModal, closeModal }: ConnectWalletInterface) => {
  const { wallets, activeAddress } = useWallet()

  const isKmd = (wallet: Wallet) => wallet.id === WalletId.KMD

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          closeModal()
        }
      }}
      open={openModal}
    >
      <DialogContent aria-label="Wallet connection" className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Select wallet provider</DialogTitle>
          <DialogDescription>
            Connect only for explicit operator actions. This MVP does not rekey wallets or run unattended execution.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          {activeAddress ? (
            <>
              <Account />
              <Separator />
            </>
          ) : null}

          {!activeAddress &&
            wallets?.map((wallet) => (
              <Button
                className="h-auto justify-start gap-3 rounded-xl border bg-card px-4 py-3"
                data-test-id={`${wallet.id}-connect`}
                key={`provider-${wallet.id}`}
                onClick={() => {
                  return wallet.connect()
                }}
                type="button"
                variant="outline"
              >
                {!isKmd(wallet) ? (
                  <img alt={`wallet_icon_${wallet.id}`} className="h-8 w-8 object-contain" src={wallet.metadata.icon} />
                ) : null}
                <span>{isKmd(wallet) ? 'LocalNet Wallet' : wallet.metadata.name}</span>
              </Button>
            ))}
        </div>

        <DialogFooter>
          {activeAddress ? (
            <Button
              data-test-id="logout"
              onClick={async () => {
                if (wallets) {
                  const activeWallet = wallets.find((w) => w.isActive)
                  if (activeWallet) {
                    await activeWallet.disconnect()
                  } else {
                    localStorage.removeItem('@txnlab/use-wallet:v3')
                    window.location.reload()
                  }
                }
              }}
              type="button"
              variant="destructive"
            >
              Logout
            </Button>
          ) : null}
          <Button data-test-id="close-wallet-modal" onClick={closeModal} type="button" variant="outline">
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default ConnectWallet
