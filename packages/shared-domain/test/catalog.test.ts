import { describe, expect, it } from 'vitest'

import { supportedAssetById, supportedProtocolById, supportedProtocols, supportedAssets } from '../src/index.js'

describe('shared-domain catalog', () => {
  it('exposes the frozen MVP protocol catalog', () => {
    expect(supportedProtocols.map((protocol) => protocol.id)).toEqual(['tinyman', 'folks-finance'])
    expect(supportedProtocolById['tinyman'].supportedActionTypes).toEqual(['swap'])
    expect(supportedProtocolById['folks-finance'].supportedActionTypes).toEqual(['lend', 'withdraw'])
  })

  it('exposes the frozen MVP asset catalog', () => {
    expect(supportedAssets.map((asset) => asset.id)).toEqual(['algo', 'usdc'])
    expect(supportedAssetById['algo'].decimals).toBe(6)
  })
})
