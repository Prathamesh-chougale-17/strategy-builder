import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

import { useShellActions } from './AppShell'

interface ConnectionGateProps {
  title: string
  body: string
}

export function ConnectionGate({ title, body }: ConnectionGateProps) {
  const { openWalletModal } = useShellActions()

  return (
    <Alert className="border-primary/20 bg-primary/5" data-testid="wallet-connection-gate">
      <AlertTitle>Wallet required: {title}</AlertTitle>
      <AlertDescription className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <span>{body}</span>
        <Button className="w-full sm:w-auto" onClick={openWalletModal} type="button">
          Connect wallet
        </Button>
      </AlertDescription>
    </Alert>
  )
}
