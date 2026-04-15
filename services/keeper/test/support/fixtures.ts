import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { SupportedAssetId, SupportedProtocolId, TriggerMetricId } from '@strategy-builder/shared-domain'
import { validateStrategyDsl, type StrategyDsl } from '@strategy-builder/strategy-dsl'

import type { ActiveStrategyRecord } from '../../src/evaluator/types.js'
import type {
  AssetStateSnapshot,
  MetricObservation,
  ProtocolStateSnapshot,
  QuoteInput,
  StrategyInputBundle,
} from '../../src/inputs/types.js'

export type StrategyFixtureName = 'algo-price-hedge' | 'algo-volatility-shelter' | 'usdc-yield-floor'

const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url))
const defaultTimestamp = '2026-04-15T02:00:00.000Z'

export function loadStrategyFixture(name: StrategyFixtureName = 'algo-price-hedge'): StrategyDsl {
  const rawFixture = readFileSync(resolve(repoRoot, 'examples', 'strategies', `${name}.json`), 'utf8')
  const validation = validateStrategyDsl(JSON.parse(rawFixture) as unknown)

  if (!validation.success) {
    throw new Error(`Strategy fixture ${name} is invalid: ${validation.errors.map((issue) => issue.message).join('; ')}`)
  }

  return validation.data
}

export function createActiveStrategyRecord(
  overrides?: Partial<ActiveStrategyRecord> & { fixtureName?: StrategyFixtureName },
): ActiveStrategyRecord {
  return {
    id: overrides?.id ?? 'strategy-1',
    currentVersionId: overrides?.currentVersionId ?? 'strategy-version-1',
    currentVersionNumber: overrides?.currentVersionNumber ?? 1,
    definition: overrides?.definition ?? loadStrategyFixture(overrides?.fixtureName),
    ...(overrides?.latestProposalAt ? { latestProposalAt: overrides.latestProposalAt } : {}),
    strategyHash: overrides?.strategyHash ?? 'strategy-hash-1',
  }
}

export function createMetricObservation(overrides?: Partial<MetricObservation>): MetricObservation {
  return {
    metricId: overrides?.metricId ?? 'price',
    value: overrides?.value ?? '0.16',
    observedAt: overrides?.observedAt ?? defaultTimestamp,
    source: overrides?.source ?? 'test-fixture',
  }
}

export function createAssetSnapshot(overrides?: Partial<AssetStateSnapshot>): AssetStateSnapshot {
  return {
    assetId: overrides?.assetId ?? 'algo',
    availableBalance: overrides?.availableBalance ?? '250',
    positionSize: overrides?.positionSize ?? '250',
    observedAt: overrides?.observedAt ?? defaultTimestamp,
  }
}

export function createProtocolState(overrides?: Partial<ProtocolStateSnapshot>): ProtocolStateSnapshot {
  return {
    protocolId: overrides?.protocolId ?? 'tinyman',
    status: overrides?.status ?? 'ready',
    checkedAt: overrides?.checkedAt ?? defaultTimestamp,
    ...(overrides?.detail ? { detail: overrides.detail } : {}),
  }
}

export function createQuoteInput(overrides?: Partial<QuoteInput>): QuoteInput {
  return {
    protocolId: overrides?.protocolId ?? 'tinyman',
    sourceAssetId: overrides?.sourceAssetId ?? 'algo',
    targetAssetId: overrides?.targetAssetId ?? 'usdc',
    quotedAt: overrides?.quotedAt ?? defaultTimestamp,
    payload: overrides?.payload ?? {
      amountOut: '39.6',
      priceImpactBps: 14,
    },
  }
}

export function createInputBundle(overrides?: Partial<StrategyInputBundle>): StrategyInputBundle {
  return {
    loadedAt: overrides?.loadedAt ?? defaultTimestamp,
    metrics: overrides?.metrics ?? [
      createMetricObservation(),
      createMetricObservation({
        metricId: 'volatility_24h',
        value: '0.08',
      }),
      createMetricObservation({
        metricId: 'supply_apy',
        value: '0.06',
      }),
    ],
    assets: overrides?.assets ?? [
      createAssetSnapshot(),
      createAssetSnapshot({
        assetId: 'usdc',
        availableBalance: '500',
        positionSize: '500',
      }),
    ],
    protocols: overrides?.protocols ?? [
      createProtocolState(),
      createProtocolState({
        protocolId: 'folks-finance',
      }),
    ],
    quotes: overrides?.quotes ?? [
      createQuoteInput(),
    ],
  }
}

export function createQuoteForAction(input: {
  protocolId?: SupportedProtocolId
  sourceAssetId?: SupportedAssetId
  targetAssetId?: SupportedAssetId
  quotedAt?: string
}): QuoteInput {
  return createQuoteInput({
    ...(input.protocolId ? { protocolId: input.protocolId } : {}),
    ...(input.sourceAssetId ? { sourceAssetId: input.sourceAssetId } : {}),
    ...(input.targetAssetId ? { targetAssetId: input.targetAssetId } : {}),
    ...(input.quotedAt ? { quotedAt: input.quotedAt } : {}),
  })
}

export function createMetricForTrigger(input: {
  metricId?: TriggerMetricId
  observedAt?: string
  value?: string
}): MetricObservation {
  return createMetricObservation({
    ...(input.metricId ? { metricId: input.metricId } : {}),
    ...(input.observedAt ? { observedAt: input.observedAt } : {}),
    ...(input.value ? { value: input.value } : {}),
  })
}
