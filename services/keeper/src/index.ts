import 'dotenv/config'

import { loadKeeperConfig } from '@strategy-builder/config'
import { createServiceLogger } from '@strategy-builder/logger'

import type { KeeperDatabaseClient } from './adapters/database.js'
import { createKeeperDatabaseClient } from './adapters/database.js'
import { createProtocolInputProvider } from './adapters/protocol-input-provider.js'
import { createKeeperProtocolAdapterRegistry } from './adapters/protocol-registry.js'
import { registerGracefulShutdown } from './graceful-shutdown.js'
import { createStrategyEvaluationJob } from './jobs/strategy-evaluation-job.js'
import { createPollingWorker } from './jobs/polling-worker.js'
import { createKeeperExecutionProposalRepository } from './repositories/execution-proposal-repository.js'
import { createStrategyLoaderRepository } from './repositories/strategy-loader.js'

async function start(): Promise<void> {
  let database: KeeperDatabaseClient | undefined
  let logger: ReturnType<typeof createServiceLogger> | undefined
  let worker: ReturnType<typeof createPollingWorker> | undefined

  try {
    const config = loadKeeperConfig(process.env)
    logger = createServiceLogger({
      service: 'keeper',
      level: config.LOG_LEVEL,
      environment: config.NODE_ENV,
    })
    database = createKeeperDatabaseClient(config.DATABASE_URL, logger)
    const readiness = await database.checkReadiness()
    if (readiness.status === 'down') {
      throw new Error(`Database is not ready: ${readiness.error ?? 'unknown readiness failure'}`)
    }

    const strategyLoader = createStrategyLoaderRepository(database.prisma)
    const proposalRepository = createKeeperExecutionProposalRepository(database.prisma)
    const adapterRegistry = createKeeperProtocolAdapterRegistry({
      adapterMode: config.KEEPER_ADAPTER_MODE,
      fixturePath: config.KEEPER_INPUT_FIXTURES_PATH,
      logger,
      network: config.KEEPER_PROTOCOL_NETWORK,
    })
    const inputProvider = createProtocolInputProvider({
      logger,
      registry: adapterRegistry,
    })
    const job = createStrategyEvaluationJob({
      database,
      dryRun: config.KEEPER_DRY_RUN,
      heartbeatLogEvery: config.KEEPER_HEARTBEAT_LOG_EVERY,
      inputProvider,
      logger,
      maxMetricAgeSeconds: config.KEEPER_MAX_METRIC_AGE_SECONDS,
      maxQuoteAgeSeconds: config.KEEPER_MAX_QUOTE_AGE_SECONDS,
      proposalRepository,
      proposalTtlSeconds: config.KEEPER_PROPOSAL_TTL_SECONDS,
      strategyLoader,
    })

    worker = createPollingWorker({
      intervalMs: config.KEEPER_POLL_INTERVAL_MS,
      jobName: 'strategy-evaluation',
      logger,
      runOnce: async () => {
        await job.runOnce()
      },
    })

    registerGracefulShutdown(async (signal) => {
      logger?.info({ signal }, 'Shutting down keeper service')
      await worker?.stop()
      await database?.close()
      logger?.info('Keeper service stopped')
    })

    logger.info(
      {
        dryRun: config.KEEPER_DRY_RUN,
        adapterMode: config.KEEPER_ADAPTER_MODE,
        deploymentStage: config.DEPLOYMENT_STAGE,
        fixturePath: config.KEEPER_INPUT_FIXTURES_PATH,
        maxMetricAgeSeconds: config.KEEPER_MAX_METRIC_AGE_SECONDS,
        maxQuoteAgeSeconds: config.KEEPER_MAX_QUOTE_AGE_SECONDS,
        pollIntervalMs: config.KEEPER_POLL_INTERVAL_MS,
        proposalTtlSeconds: config.KEEPER_PROPOSAL_TTL_SECONDS,
        protocolNetwork: config.KEEPER_PROTOCOL_NETWORK,
        vaultAutomationMode: config.VAULT_AUTOMATION_MODE,
      },
      'Keeper service started',
    )

    worker.start()
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown startup error'

    logger?.fatal(
      {
        error: message,
      },
      'Keeper service failed to start',
    )

    if (!logger) {
      console.error('Keeper service failed to start', message)
    }

    await worker?.stop()
    await database?.close()
    process.exitCode = 1
  }
}

void start()
