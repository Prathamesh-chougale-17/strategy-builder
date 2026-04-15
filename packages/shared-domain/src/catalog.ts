export const strategyStatusValues = ['draft', 'active', 'paused', 'archived'] as const
export const executionProposalStatusValues = [
  'pending',
  'prepared',
  'awaiting_user_signature',
  'submitted',
  'confirmed',
  'failed',
  'cancelled',
] as const
export const executionAttemptStatusValues = [
  'pending',
  'prepared',
  'awaiting_user_signature',
  'submitted',
  'confirmed',
  'failed',
  'cancelled',
] as const

export const actionTypeValues = ['swap', 'lend', 'withdraw'] as const
export const triggerOperatorValues = ['gt', 'gte', 'lt', 'lte'] as const
export const triggerMetricIdValues = ['price', 'supply_apy', 'volatility_24h'] as const

export const supportedAssetCatalog = [
  {
    id: 'algo',
    symbol: 'ALGO',
    displayName: 'Algorand',
    chain: 'algorand',
    kind: 'native',
    decimals: 6,
    isStablecoin: false,
    isMvpEnabled: true,
  },
  {
    id: 'usdc',
    symbol: 'USDC',
    displayName: 'USD Coin',
    chain: 'algorand',
    kind: 'asa',
    decimals: 6,
    isStablecoin: true,
    isMvpEnabled: true,
  },
] as const

export const supportedProtocolCatalog = [
  {
    id: 'tinyman',
    displayName: 'Tinyman',
    category: 'swap',
    supportedActionTypes: ['swap'],
    isMvpEnabled: true,
  },
  {
    id: 'folks-finance',
    displayName: 'Folks Finance',
    category: 'lending',
    supportedActionTypes: ['lend', 'withdraw'],
    isMvpEnabled: true,
  },
] as const

export type StrategyStatus = (typeof strategyStatusValues)[number]
export type ExecutionProposalStatus = (typeof executionProposalStatusValues)[number]
export type ExecutionAttemptStatus = (typeof executionAttemptStatusValues)[number]
export type ActionType = (typeof actionTypeValues)[number]
export type TriggerOperator = (typeof triggerOperatorValues)[number]
export type TriggerMetricId = (typeof triggerMetricIdValues)[number]
export type SupportedAssetId = (typeof supportedAssetCatalog)[number]['id']
export type SupportedProtocolId = (typeof supportedProtocolCatalog)[number]['id']

export const supportedAssetIds = supportedAssetCatalog.map((asset) => asset.id) as readonly SupportedAssetId[]
export const supportedProtocolIds = supportedProtocolCatalog.map((protocol) => protocol.id) as readonly SupportedProtocolId[]

export const supportedAssetById = Object.freeze(
  Object.fromEntries(supportedAssetCatalog.map((asset) => [asset.id, asset])),
) as Readonly<Record<SupportedAssetId, (typeof supportedAssetCatalog)[number]>>

export const supportedProtocolById = Object.freeze(
  Object.fromEntries(supportedProtocolCatalog.map((protocol) => [protocol.id, protocol])),
) as Readonly<Record<SupportedProtocolId, (typeof supportedProtocolCatalog)[number]>>
