import { AlgorandClient } from '@algorandfoundation/algokit-utils'

import { HelloWorldClient } from '../../contracts/HelloWorld'
import type { AppWalletState } from '../../hooks/useAppWallet'
import type { PreparedExecutionDto } from '../../api/schemas'

export interface SignedExecutionResult {
  confirmationRound?: number
  signedPayload?: unknown
  transactionIds: string[]
}

function readConfirmedRound(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }

  if (typeof value === 'bigint') {
    return Number(value)
  }

  return undefined
}

export async function executePreparedExecution(
  prepared: PreparedExecutionDto,
  wallet: AppWalletState,
): Promise<SignedExecutionResult> {
  if (!wallet.activeAddress) {
    throw new Error('Connect a wallet before preparing an execution proposal')
  }

  if (import.meta.env.VITE_ENABLE_E2E_WALLET === 'true') {
    return {
      confirmationRound: 1,
      signedPayload: {
        mode: 'e2e-wallet',
        typedClient: prepared.contractCall.typedClient,
      },
      transactionIds: [`E2E-${prepared.attempt.id}`],
    }
  }

  if (!prepared.contractCall.appId) {
    throw new Error('Prepared execution is missing a controller app id. Set ALGO_CONTROLLER_APP_ID for the API.')
  }

  if (!wallet.algodClient || !wallet.transactionSigner) {
    throw new Error('The connected wallet does not expose a transaction signer for this network')
  }

  const algorand = AlgorandClient.fromClients({
    algod: wallet.algodClient,
  })
  const client = new HelloWorldClient({
    algorand,
    appId: BigInt(prepared.contractCall.appId),
    defaultSender: wallet.activeAddress,
    defaultSigner: wallet.transactionSigner,
  })
  const result = await client.send.hello({
    args: {
      name: prepared.contractCall.args.name,
    },
  })

  return {
    confirmationRound: readConfirmedRound(result.confirmations[0]?.confirmedRound),
    signedPayload: {
      appId: prepared.contractCall.appId,
      contractName: prepared.contractCall.contractName,
      method: prepared.contractCall.method,
      typedClient: prepared.contractCall.typedClient,
    },
    transactionIds: result.txIds,
  }
}
