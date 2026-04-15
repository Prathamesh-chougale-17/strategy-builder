import type {
  Action,
  BranchTaken,
  ExecutionPreflight,
  Guardrails,
  SupportedAssetId,
  SupportedProtocolId,
  TriggerSnapshot,
} from '@strategy-builder/shared-domain'
import type { StrategyDsl } from '@strategy-builder/strategy-dsl'

import type {
  AssetStateSnapshot,
  MetricObservation,
  ProtocolStateSnapshot,
  QuoteInput,
} from '../inputs/types.js'

export type EvaluationSkipReason =
  | 'cooldown_active'
  | 'metric_missing'
  | 'metric_stale'
  | 'min_balance_not_met'
  | 'portfolio_state_missing'
  | 'position_limit_exceeded'
  | 'protocol_not_ready'
  | 'quote_missing'
  | 'quote_stale'

export interface ActiveStrategyRecord {
  currentVersionId: string
  currentVersionNumber: number
  definition: StrategyDsl
  id: string
  latestProposalAt?: string
  strategyHash: string
  walletAddress?: string
}

export interface BranchDecision {
  action: Action
  branchTaken: BranchTaken
  metricObservation: MetricObservation
  reason: string
  triggerSnapshot: TriggerSnapshot
}

export interface ProposalDraft {
  branchTaken: BranchTaken
  expiresAt: string
  guardrails: Guardrails
  intendedActions: [Action]
  preflight: ExecutionPreflight
  proposedAt: string
  quoteSnapshot?: QuoteInput
  reason: string
  status: 'pending_approval'
  strategyHash: string
  strategyId: string
  strategyVersion: StrategyDsl['version']
  strategyVersionId: string
  triggerSnapshot: TriggerSnapshot
}

export interface EvaluationDecisionLog {
  branchTaken?: BranchTaken
  idempotencyKey?: string
  metricId: string
  observedValue?: string
  preflightStatuses?: Array<{ code: string; status: string }>
  proposalStatus?: 'created' | 'dry_run' | 'duplicate'
  reason: string
  skipReason?: EvaluationSkipReason
  strategyId: string
  strategyVersionId: string
}

export interface BranchSelectionOptions {
  evaluatedAt: string
  maxMetricAgeSeconds: number
  metricObservation?: MetricObservation
  strategy: ActiveStrategyRecord
}

export interface ProposalDraftOptions {
  assetSnapshot?: AssetStateSnapshot
  decision: BranchDecision
  evaluatedAt: string
  lastProposalAt?: string
  maxQuoteAgeSeconds: number
  protocolState?: ProtocolStateSnapshot
  proposalTtlSeconds: number
  quote?: QuoteInput
  strategy: ActiveStrategyRecord
}

export type BranchSelectionResult =
  | { kind: 'skip'; log: EvaluationDecisionLog; reason: EvaluationSkipReason }
  | { decision: BranchDecision; kind: 'selected'; log: EvaluationDecisionLog }

export type ProposalDraftResult =
  | { kind: 'proposal'; log: EvaluationDecisionLog; proposal: ProposalDraft }
  | { kind: 'skip'; log: EvaluationDecisionLog; reason: EvaluationSkipReason }

export interface StrategyInputRequest {
  protocolId: SupportedProtocolId
  sourceAssetId: SupportedAssetId
  targetAssetId: SupportedAssetId
}
