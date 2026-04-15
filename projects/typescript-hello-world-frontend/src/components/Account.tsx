import { useWallet } from '@txnlab/use-wallet-react'
import { useMemo } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

import { ellipseAddress } from '../utils/ellipseAddress'
import { getAlgodConfigFromViteEnvironment } from '../utils/network/getAlgoClientConfigs'

const Account = () => {
  const { activeAddress } = useWallet()
  const algoConfig = getAlgodConfigFromViteEnvironment()

  const networkName = useMemo(() => {
    return algoConfig.network === '' ? 'localnet' : algoConfig.network.toLocaleLowerCase()
  }, [algoConfig.network])

  return (
    <Card>
      <CardHeader>
        <CardDescription>Connected account</CardDescription>
        <CardTitle className="text-base">
          <a href={`https://lora.algokit.io/${networkName}/account/${activeAddress}/`} rel="noreferrer" target="_blank">
            {ellipseAddress(activeAddress)}
          </a>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Badge variant="secondary">Network: {networkName}</Badge>
      </CardContent>
    </Card>
  )
}

export default Account
