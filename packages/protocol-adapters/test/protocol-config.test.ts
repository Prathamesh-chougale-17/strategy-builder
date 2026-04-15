import { describe, expect, it } from 'vitest'

import { getProtocolAdapterEnvironmentConfig } from '../src/protocol-config.js'

describe('protocol adapter config catalog', () => {
  it('centralizes Tinyman mainnet identifiers', () => {
    const config = getProtocolAdapterEnvironmentConfig('tinyman', 'mainnet')

    expect(config.appIds.validatorApp).toBe(1002541853)
    expect(config.assetIds.algo).toBe(0)
    expect(config.assetIds.usdc).toBe(31566704)
  })

  it('centralizes Folks Finance mainnet identifiers', () => {
    const config = getProtocolAdapterEnvironmentConfig('folks-finance', 'mainnet')

    expect(config.appIds.poolManagerApp).toBe(971350278)
    expect(config.appIds.depositApp).toBe(971353536)
    expect(config.appIds.algoPoolApp).toBe(971368268)
    expect(config.appIds.usdcPoolApp).toBe(971372237)
    expect(config.appIds.lendingPool).toBe(3184333108)
    expect(config.assetIds.usdc).toBe(31566704)
  })
})
