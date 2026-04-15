import type {
  Action,
  ActionType,
  ActionQuote,
  AssetStateSnapshot,
  Guardrails,
  MetricObservation,
  ProtocolActionIntent,
  ProtocolFailureDescriptor,
  ProtocolPreconditionResult,
  ProtocolStateSnapshot,
  SupportedAssetId,
  SupportedProtocolId,
} from '@strategy-builder/shared-domain'
import type { StrategyDsl } from '@strategy-builder/strategy-dsl'

import type { ProtocolAdapterEnvironmentConfig, ProtocolAdapterNetwork } from './protocol-config.js'

export interface FetchMetricInputsRequest {
  now: string
  strategy: StrategyDsl
  walletAddress?: string
}

export interface FetchMetricInputsResult {
  assets: AssetStateSnapshot[]
  metrics: MetricObservation[]
  protocols: ProtocolStateSnapshot[]
}

export interface QuoteActionRequest {
  action: Action
  amount: string
  now: string
  sourceAssetId: SupportedAssetId
  walletAddress?: string
}

export interface ValidatePreconditionsRequest {
  action: Action
  guardrails: Guardrails
  now: string
  quote?: ActionQuote
  sourceAssetId: SupportedAssetId
  walletAddress?: string
}

export interface BuildIntentRequest {
  action: Action
  createdAt: string
  guardrails?: Guardrails
  quote?: ActionQuote
  sourceAssetId: SupportedAssetId
  walletAddress: string
}

export interface ParsePositionStateRequest {
  observedAt: string
  rawPosition: unknown
  sourceAssetId: SupportedAssetId
  walletAddress?: string
}

export interface ProtocolAdapterDependencies {
  config: ProtocolAdapterEnvironmentConfig
  network: ProtocolAdapterNetwork
}

export interface ProtocolAdapter {
  buildIntent(request: BuildIntentRequest): Promise<ProtocolActionIntent>
  describeFailure(error: unknown): ProtocolFailureDescriptor
  fetchMetricInputs(request: FetchMetricInputsRequest): Promise<FetchMetricInputsResult>
  getProtocolId(): SupportedProtocolId
  getSupportedActions(): ActionType[]
  parsePositionState(request: ParsePositionStateRequest): AssetStateSnapshot | undefined
  quoteAction(request: QuoteActionRequest): Promise<ActionQuote | null>
  validatePreconditions(request: ValidatePreconditionsRequest): Promise<ProtocolPreconditionResult>
}
