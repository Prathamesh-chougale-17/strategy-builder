import {
  actionTypeValues,
  strategyStatusValues,
  supportedAssets,
  supportedProtocols,
  triggerMetricIdValues,
  triggerOperatorValues,
  type ActionType,
  type StrategyDefinition,
  type StrategyStatus,
  type SupportedAsset,
  type SupportedAssetId,
  type SupportedProtocol,
} from '@strategy-builder/shared-domain'
import {
  CURRENT_STRATEGY_DSL_VERSION,
  canonicalizeStrategyDslJson,
  validateStrategyDsl,
  type StrategyDsl,
} from '@strategy-builder/strategy-dsl'

import type { ApiErrorDetail } from '../../api/schemas'

export interface StrategyActionDraft {
  type: ActionType
  protocolId: string
  targetAssetId: SupportedAssetId
}

export interface StrategyBuilderDraft {
  status: StrategyStatus
  name: string
  description: string
  sourceAssetId: SupportedAssetId
  triggerMetricId: (typeof triggerMetricIdValues)[number]
  triggerOperator: (typeof triggerOperatorValues)[number]
  triggerThreshold: string
  ifTrue: StrategyActionDraft
  ifFalse: StrategyActionDraft
  maxSlippageBps: string
  cooldownSeconds: string
  minBalance: string
  maxPositionSize: string
}

export interface StrategyBuilderCompileResult {
  isValid: boolean
  definition?: StrategyDsl
  compiledJson?: string
  errors: Record<string, string>
  generalErrors: string[]
}

export const CREATE_STATUS_OPTIONS: StrategyStatus[] = strategyStatusValues.filter(
  (status): status is StrategyStatus => status === 'active' || status === 'draft',
)

export const ACTION_OPTIONS = [...actionTypeValues]
export const METRIC_OPTIONS = [...triggerMetricIdValues]
export const OPERATOR_OPTIONS = [...triggerOperatorValues]

function getDefaultProtocolId(actionType: ActionType): string {
  return getSupportedProtocolsForAction(actionType)[0]?.id ?? supportedProtocols[0]?.id ?? 'tinyman'
}

function getDefaultTargetAssetId(actionType: ActionType, sourceAssetId: SupportedAssetId): SupportedAssetId {
  return (getTargetAssetOptions(actionType, sourceAssetId)[0]?.id ?? sourceAssetId) as SupportedAssetId
}

function sanitizeActionDraft(action: StrategyActionDraft, sourceAssetId: SupportedAssetId): StrategyActionDraft {
  const supportedProtocolIds = getSupportedProtocolsForAction(action.type).map((protocol) => protocol.id)
  const protocolId = supportedProtocolIds.includes(action.protocolId) ? action.protocolId : getDefaultProtocolId(action.type)
  const targetAssetOptions = getTargetAssetOptions(action.type, sourceAssetId)
  const targetAssetId = targetAssetOptions.some((asset) => asset.id === action.targetAssetId)
    ? action.targetAssetId
    : getDefaultTargetAssetId(action.type, sourceAssetId)

  return {
    type: action.type,
    protocolId,
    targetAssetId,
  }
}

export function getSupportedProtocolsForAction(actionType: ActionType): SupportedProtocol[] {
  return supportedProtocols.filter((protocol) => protocol.supportedActionTypes.includes(actionType))
}

export function getTargetAssetOptions(actionType: ActionType, sourceAssetId: SupportedAssetId): SupportedAsset[] {
  if (actionType === 'swap') {
    return supportedAssets.filter((asset) => asset.id !== sourceAssetId)
  }

  return supportedAssets.filter((asset) => asset.id === sourceAssetId)
}

export function createDefaultStrategyBuilderDraft(): StrategyBuilderDraft {
  return sanitizeStrategyBuilderDraft({
    status: 'active',
    name: '',
    description: '',
    sourceAssetId: 'algo',
    triggerMetricId: 'price',
    triggerOperator: 'lt',
    triggerThreshold: '0.18',
    ifTrue: {
      type: 'swap',
      protocolId: 'tinyman',
      targetAssetId: 'usdc',
    },
    ifFalse: {
      type: 'lend',
      protocolId: 'folks-finance',
      targetAssetId: 'algo',
    },
    maxSlippageBps: '100',
    cooldownSeconds: '3600',
    minBalance: '10',
    maxPositionSize: '1000',
  })
}

export function createStrategyBuilderDraftFromDefinition(
  definition: StrategyDefinition,
  status: StrategyStatus,
): StrategyBuilderDraft {
  return sanitizeStrategyBuilderDraft({
    status,
    name: definition.name,
    description: definition.description ?? '',
    sourceAssetId: definition.sourceAssetId as SupportedAssetId,
    triggerMetricId: definition.trigger.metricId,
    triggerOperator: definition.trigger.operator,
    triggerThreshold: definition.trigger.threshold,
    ifTrue: {
      type: definition.branches.ifTrue.type,
      protocolId: definition.branches.ifTrue.protocolId,
      targetAssetId: definition.branches.ifTrue.targetAssetId as SupportedAssetId,
    },
    ifFalse: {
      type: definition.branches.ifFalse.type,
      protocolId: definition.branches.ifFalse.protocolId,
      targetAssetId: definition.branches.ifFalse.targetAssetId as SupportedAssetId,
    },
    maxSlippageBps: String(definition.guardrails.maxSlippageBps),
    cooldownSeconds: String(definition.guardrails.cooldownSeconds),
    minBalance: definition.guardrails.minBalance,
    maxPositionSize: definition.guardrails.maxPositionSize,
  })
}

export function sanitizeStrategyBuilderDraft(draft: StrategyBuilderDraft): StrategyBuilderDraft {
  return {
    ...draft,
    ifTrue: sanitizeActionDraft(draft.ifTrue, draft.sourceAssetId),
    ifFalse: sanitizeActionDraft(draft.ifFalse, draft.sourceAssetId),
  }
}

export function toStrategyDslInput(draft: StrategyBuilderDraft): StrategyDsl {
  const sanitized = sanitizeStrategyBuilderDraft(draft)

  return {
    version: CURRENT_STRATEGY_DSL_VERSION,
    name: sanitized.name,
    description: sanitized.description || undefined,
    sourceAssetId: sanitized.sourceAssetId,
    trigger: {
      kind: 'metric_threshold',
      metricId: sanitized.triggerMetricId,
      operator: sanitized.triggerOperator,
      threshold: sanitized.triggerThreshold,
    },
    branches: {
      ifTrue: sanitized.ifTrue,
      ifFalse: sanitized.ifFalse,
    },
    guardrails: {
      maxSlippageBps: Number(sanitized.maxSlippageBps),
      cooldownSeconds: Number(sanitized.cooldownSeconds),
      minBalance: sanitized.minBalance,
      maxPositionSize: sanitized.maxPositionSize,
    },
  }
}

export function normalizeApiValidationErrors(details: ApiErrorDetail[]): {
  errors: Record<string, string>
  generalErrors: string[]
} {
  const errors: Record<string, string> = {}
  const generalErrors: string[] = []

  for (const detail of details) {
    const normalizedPath = detail.path.replace(/^definition\./, '')

    if (normalizedPath === 'definition' || normalizedPath === '$') {
      generalErrors.push(detail.message)
      continue
    }

    if (!errors[normalizedPath]) {
      errors[normalizedPath] = detail.message
    }
  }

  return { errors, generalErrors }
}

export function compileStrategyBuilderDraft(draft: StrategyBuilderDraft): StrategyBuilderCompileResult {
  const input = toStrategyDslInput(draft)
  const validation = validateStrategyDsl(input)

  if (!validation.success) {
    const errors: Record<string, string> = {}
    const generalErrors: string[] = []

    for (const issue of validation.errors) {
      if (issue.path === '$' || issue.path === 'branches') {
        generalErrors.push(issue.message)
      } else if (!errors[issue.path]) {
        errors[issue.path] = issue.message
      }
    }

    return {
      isValid: false,
      errors,
      generalErrors,
    }
  }

  return {
    isValid: true,
    definition: validation.data,
    compiledJson: canonicalizeStrategyDslJson(validation.data),
    errors: {},
    generalErrors: [],
  }
}
