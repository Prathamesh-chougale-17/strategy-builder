import type {
  GuardrailCheck,
  ProtocolActionIntent,
  ProtocolFailureDescriptor,
  ProtocolStateSnapshot,
  SupportedAssetId,
  SupportedProtocolId,
} from '@strategy-builder/shared-domain'

export function createProtocolState(
  protocolId: SupportedProtocolId,
  checkedAt: string,
  status: ProtocolStateSnapshot['status'],
  detail?: string,
): ProtocolStateSnapshot {
  return {
    protocolId,
    checkedAt,
    status,
    ...(detail ? { detail } : {}),
  }
}

export function createProtocolCheck(
  code: GuardrailCheck['code'],
  status: GuardrailCheck['status'],
  message: string,
  details?: Partial<Pick<GuardrailCheck, 'actualValue' | 'expectedValue'>>,
): GuardrailCheck {
  return {
    code,
    status,
    message,
    ...(details?.actualValue ? { actualValue: details.actualValue } : {}),
    ...(details?.expectedValue ? { expectedValue: details.expectedValue } : {}),
  }
}

export function createFailureDescriptor(
  code: string,
  message: string,
  retryable: boolean,
  details?: unknown,
): ProtocolFailureDescriptor {
  return {
    code,
    message,
    retryable,
    ...(details !== undefined ? { details } : {}),
  }
}

export function createIntentSummary(
  protocolId: SupportedProtocolId,
  actionType: ProtocolActionIntent['actionType'],
  sourceAssetId: SupportedAssetId,
  targetAssetId: SupportedAssetId,
  createdAt: string,
  summary: string,
  steps: ProtocolActionIntent['steps'],
  metadata?: ProtocolActionIntent['metadata'],
): ProtocolActionIntent {
  return {
    protocolId,
    actionType,
    sourceAssetId,
    targetAssetId,
    createdAt,
    summary,
    steps,
    ...(metadata ? { metadata } : {}),
  }
}

export function extractStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') {
    return undefined
  }

  if ('status' in error && typeof error.status === 'number') {
    return error.status
  }

  if ('statusCode' in error && typeof error.statusCode === 'number') {
    return error.statusCode
  }

  return undefined
}
