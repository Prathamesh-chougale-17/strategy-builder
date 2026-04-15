import { describe, expect, it, vi } from 'vitest'

import { createBufferedLogger } from '@strategy-builder/test-helpers'

import { createStrategyEvaluationJob } from '../src/jobs/strategy-evaluation-job.js'
import type { StrategyEvaluationJobOptions } from '../src/jobs/strategy-evaluation-job.js'
import type { KeeperDatabaseClient } from '../src/adapters/database.js'
import type { StrategyInputProvider } from '../src/inputs/types.js'
import type { KeeperExecutionProposalRepository } from '../src/repositories/execution-proposal-repository.js'
import type { StrategyLoaderRepository } from '../src/repositories/strategy-loader.js'
import {
  createActiveStrategyRecord,
  createAssetSnapshot,
  createInputBundle,
  createMetricObservation,
  createProtocolState,
  createQuoteInput,
} from './support/fixtures.js'

function createFreshInputBundle() {
  const observedAt = new Date().toISOString()

  return createInputBundle({
    loadedAt: observedAt,
    metrics: [
      createMetricObservation({
        metricId: 'price',
        observedAt,
        value: '0.16',
      }),
      createMetricObservation({
        metricId: 'volatility_24h',
        observedAt,
        value: '0.08',
      }),
      createMetricObservation({
        metricId: 'supply_apy',
        observedAt,
        value: '0.06',
      }),
    ],
    assets: [
      createAssetSnapshot({
        assetId: 'algo',
        observedAt,
      }),
      createAssetSnapshot({
        assetId: 'usdc',
        availableBalance: '500',
        observedAt,
        positionSize: '500',
      }),
    ],
    protocols: [
      createProtocolState({
        checkedAt: observedAt,
        protocolId: 'tinyman',
      }),
      createProtocolState({
        checkedAt: observedAt,
        protocolId: 'folks-finance',
      }),
    ],
    quotes: [
      createQuoteInput({
        protocolId: 'tinyman',
        quotedAt: observedAt,
        sourceAssetId: 'algo',
        targetAssetId: 'usdc',
      }),
    ],
  })
}

function createJobHarness(overrides?: {
  checkReadiness?: ReturnType<typeof vi.fn>
  createPendingProposal?: ReturnType<typeof vi.fn>
  dryRun?: boolean
  inputBundle?: Awaited<ReturnType<StrategyInputProvider['loadInputs']>>
  strategies?: Awaited<ReturnType<StrategyLoaderRepository['listActiveStrategies']>>
}) {
  const { logger, readOutput } = createBufferedLogger('keeper-test')
  const checkReadiness =
    overrides?.checkReadiness ??
    vi.fn().mockResolvedValue({
      status: 'up',
      checkedAt: '2026-04-15T02:02:00.000Z',
      latencyMs: 2,
    })
  const listActiveStrategies =
    vi.fn<StrategyLoaderRepository['listActiveStrategies']>().mockResolvedValue(
      overrides?.strategies ?? [createActiveStrategyRecord({ fixtureName: 'algo-price-hedge' })],
    )
  const loadInputs =
    vi.fn<StrategyInputProvider['loadInputs']>().mockResolvedValue(overrides?.inputBundle ?? createFreshInputBundle())
  const createPendingProposal =
    overrides?.createPendingProposal ??
    vi.fn<KeeperExecutionProposalRepository['createPendingProposal']>().mockResolvedValue({
      kind: 'created',
      id: 'proposal-1',
    })

  const database: KeeperDatabaseClient = {
    prisma: {} as KeeperDatabaseClient['prisma'],
    checkReadiness,
    close: vi.fn().mockResolvedValue(undefined),
  }
  const strategyLoader: StrategyLoaderRepository = {
    listActiveStrategies,
  }
  const inputProvider: StrategyInputProvider = {
    loadInputs,
  }
  const proposalRepository: KeeperExecutionProposalRepository = {
    createPendingProposal,
  }

  const job = createStrategyEvaluationJob({
    database,
    dryRun: overrides?.dryRun ?? false,
    heartbeatLogEvery: 5,
    inputProvider,
    logger,
    maxMetricAgeSeconds: 300,
    maxQuoteAgeSeconds: 120,
    proposalRepository,
    proposalTtlSeconds: 900,
    strategyLoader,
  } satisfies StrategyEvaluationJobOptions)

  return {
    checkReadiness,
    createPendingProposal,
    job,
    listActiveStrategies,
    loadInputs,
    readOutput,
  }
}

describe('strategy evaluation job', () => {
  it('creates execution proposals for eligible strategies', async () => {
    const harness = createJobHarness()

    const summary = await harness.job.runOnce()

    expect(summary).toMatchObject({
      activeStrategies: 1,
      dryRunProposals: 0,
      duplicateProposals: 0,
      failedStrategies: 0,
      proposalsCreated: 1,
      skippedStrategies: 0,
    })
    expect(harness.createPendingProposal).toHaveBeenCalledTimes(1)
    const persistedInput = harness.createPendingProposal.mock.calls[0]?.[0] as
      | Parameters<KeeperExecutionProposalRepository['createPendingProposal']>[0]
      | undefined
    expect(persistedInput).toBeDefined()
    expect(persistedInput?.branchTaken).toBe('ifTrue')
    expect(persistedInput?.idempotencyKey).toMatch(/^[a-f0-9]{64}$/)
    expect(persistedInput?.status).toBe('pending_approval')
    expect(persistedInput?.intendedActions[0]).toMatchObject({
      protocolId: 'tinyman',
      type: 'swap',
    })

    expect(harness.readOutput()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          msg: 'Keeper evaluated strategy',
          proposalStatus: 'created',
          strategyId: 'strategy-1',
        }),
      ]),
    )
  })

  it('supports dry-run mode without persisting proposals', async () => {
    const harness = createJobHarness({
      dryRun: true,
    })

    const summary = await harness.job.runOnce()

    expect(summary).toMatchObject({
      dryRunProposals: 1,
      proposalsCreated: 0,
    })
    expect(harness.createPendingProposal).not.toHaveBeenCalled()
    expect(harness.readOutput()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          msg: 'Keeper evaluated strategy',
          proposalStatus: 'dry_run',
        }),
      ]),
    )
  })

  it('counts duplicate proposals without failing the run', async () => {
    const harness = createJobHarness({
      createPendingProposal: vi.fn<KeeperExecutionProposalRepository['createPendingProposal']>().mockResolvedValue({
        kind: 'duplicate',
        id: 'proposal-existing',
      }),
    })

    const summary = await harness.job.runOnce()

    expect(summary).toMatchObject({
      duplicateProposals: 1,
      proposalsCreated: 0,
    })
  })

  it('skips strategies when required market data is missing', async () => {
    const harness = createJobHarness({
      inputBundle: createInputBundle({
        metrics: [],
      }),
    })

    const summary = await harness.job.runOnce()

    expect(summary).toMatchObject({
      skippedStrategies: 1,
      proposalsCreated: 0,
    })
    expect(harness.createPendingProposal).not.toHaveBeenCalled()
    expect(harness.readOutput()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          msg: 'Keeper evaluated strategy',
          skipReason: 'metric_missing',
        }),
      ]),
    )
  })

  it('marks the strategy as failed when proposal persistence throws', async () => {
    const harness = createJobHarness({
      createPendingProposal: vi.fn<KeeperExecutionProposalRepository['createPendingProposal']>().mockRejectedValue(
        new Error('write failed'),
      ),
    })

    const summary = await harness.job.runOnce()

    expect(summary).toMatchObject({
      failedStrategies: 1,
      proposalsCreated: 0,
    })
    expect(harness.readOutput()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          msg: 'Keeper strategy evaluation failed',
          strategyId: 'strategy-1',
        }),
      ]),
    )
  })

  it('short-circuits when the database readiness check fails', async () => {
    const harness = createJobHarness({
      checkReadiness: vi.fn().mockResolvedValue({
        status: 'down',
        checkedAt: '2026-04-15T02:02:00.000Z',
        latencyMs: 12,
        error: 'connection refused',
      }),
    })

    const summary = await harness.job.runOnce()

    expect(summary).toMatchObject({
      activeStrategies: 0,
      proposalsCreated: 0,
      skippedStrategies: 0,
    })
    expect(harness.listActiveStrategies).not.toHaveBeenCalled()
    expect(harness.loadInputs).not.toHaveBeenCalled()
    expect(harness.createPendingProposal).not.toHaveBeenCalled()
  })
})
