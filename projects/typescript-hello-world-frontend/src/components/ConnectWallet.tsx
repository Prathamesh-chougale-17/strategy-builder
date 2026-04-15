import { useWallet, Wallet, WalletId } from '@txnlab/use-wallet-react'
import Account from './Account'

interface ConnectWalletInterface {
  openModal: boolean
  closeModal: () => void
}

const ConnectWallet = ({ openModal, closeModal }: ConnectWalletInterface) => {
  const { wallets, activeAddress } = useWallet()

  const isKmd = (wallet: Wallet) => wallet.id === WalletId.KMD

  return (
    <dialog
      aria-label="Wallet connection"
      className={`modal ${openModal ? 'modal-open' : ''}`}
      id="connect_wallet_modal"
      open={openModal}
      style={{ display: openModal ? 'grid' : 'none' }}
    >
      <div className="modal-box">
        <div className="modal-header">
          <div>
            <p className="eyebrow">Wallet connection</p>
            <h3>Select wallet provider</h3>
          </div>
          <button className="ghost-button" onClick={closeModal} type="button">
            Close
          </button>
        </div>

        <div className="wallet-provider-list">
          {activeAddress && (
            <>
              <Account />
              <div className="section-divider" />
            </>
          )}

          {!activeAddress &&
            wallets?.map((wallet) => (
              <button
                className="wallet-provider-card"
                data-test-id={`${wallet.id}-connect`}
                key={`provider-${wallet.id}`}
                type="button"
                onClick={() => {
                  return wallet.connect()
                }}
              >
                {!isKmd(wallet) && (
                  <img
                    alt={`wallet_icon_${wallet.id}`}
                    src={wallet.metadata.icon}
                    style={{ objectFit: 'contain', width: '30px', height: 'auto' }}
                  />
                )}
                <span>{isKmd(wallet) ? 'LocalNet Wallet' : wallet.metadata.name}</span>
              </button>
            ))}
        </div>

        <div className="modal-actions">
          <button
            className="secondary-button"
            data-test-id="close-wallet-modal"
            type="button"
            onClick={() => {
              closeModal()
            }}
          >
            Close
          </button>
          {activeAddress && (
            <button
              className="danger-button"
              data-test-id="logout"
              type="button"
              onClick={async () => {
                if (wallets) {
                  const activeWallet = wallets.find((w) => w.isActive)
                  if (activeWallet) {
                    await activeWallet.disconnect()
                  } else {
                    // Required for logout/cleanup of inactive providers
                    // For instance, when you login to localnet wallet and switch network
                    // to testnet/mainnet or vice verse.
                    localStorage.removeItem('@txnlab/use-wallet:v3')
                    window.location.reload()
                  }
                }
              }}
            >
              Logout
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}
export default ConnectWallet
