import { useWallet } from '@txnlab/use-wallet-react'
import { useMemo } from 'react'
import { ellipseAddress } from '../utils/ellipseAddress'
import { getAlgodConfigFromViteEnvironment } from '../utils/network/getAlgoClientConfigs'

const Account = () => {
  const { activeAddress } = useWallet()
  const algoConfig = getAlgodConfigFromViteEnvironment()

  const networkName = useMemo(() => {
    return algoConfig.network === '' ? 'localnet' : algoConfig.network.toLocaleLowerCase()
  }, [algoConfig.network])

  return (
    <section className="account-card">
      <p className="eyebrow">Connected account</p>
      <a
        className="account-link"
        href={`https://lora.algokit.io/${networkName}/account/${activeAddress}/`}
        rel="noreferrer"
        target="_blank"
      >
        {ellipseAddress(activeAddress)}
      </a>
      <p className="account-network">Network: {networkName}</p>
    </section>
  )
}

export default Account
