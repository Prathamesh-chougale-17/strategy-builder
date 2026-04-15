import Fastify from 'fastify'
import type { ApiConfig } from '@strategy-builder/config'
import type { AppLogger } from '@strategy-builder/logger'

import type { DatabaseClient } from './plugins/database.js'
import { createApiProtocolAdapterRegistry } from './adapters/protocol-registry.js'
import { setupErrorHandler } from './plugins/error-handler.js'
import { generateRequestId, setupRequestContext } from './plugins/request-context.js'
import { setupSecurity } from './plugins/security.js'
import { createExecutionProposalRepository } from './repositories/execution-proposal-repository.js'
import { createStrategyRepository } from './repositories/strategy-repository.js'
import { createSupportedConfigRepository } from './repositories/supported-config-repository.js'
import { createWalletOwnerRepository } from './repositories/wallet-owner-repository.js'
import { executionProposalRoutes } from './routes/execution-proposals.js'
import { healthRoutes } from './routes/health.js'
import { strategyRoutes } from './routes/strategies.js'
import { createExecutionProposalService } from './services/execution-proposal-service.js'
import { createStrategyService } from './services/strategy-service.js'

export interface BuildApiAppOptions {
  config: ApiConfig
  database: DatabaseClient
  logger: AppLogger
}

export async function buildApiApp(options: BuildApiAppOptions) {
  const app = Fastify({
    bodyLimit: options.config.API_BODY_LIMIT_BYTES,
    genReqId: (request) => generateRequestId(request.headers['x-request-id']),
    loggerInstance: options.logger,
    requestIdHeader: 'x-request-id',
    requestIdLogLabel: 'requestId',
    disableRequestLogging: options.config.NODE_ENV === 'test',
  })
  const strategyRepository = createStrategyRepository(options.database.prisma)
  const walletOwnerRepository = createWalletOwnerRepository(options.database.prisma)
  const supportedConfigRepository = createSupportedConfigRepository(options.database.prisma)
  const executionProposalRepository = createExecutionProposalRepository(options.database.prisma)
  const protocolRegistry = createApiProtocolAdapterRegistry()
  const strategyService = createStrategyService({
    strategyRepository,
    supportedConfigRepository,
    walletOwnerRepository,
  })
  const executionProposalService = createExecutionProposalService({
    config: options.config,
    protocolRegistry,
    repository: executionProposalRepository,
  })

  app.addHook('onClose', async () => {
    await options.database.close()
  })

  setupRequestContext(app)
  setupErrorHandler(app)
  await setupSecurity(app, options.config)
  await app.register(healthRoutes, {
    database: options.database,
    serviceName: 'api',
  })
  await app.register(strategyRoutes, {
    config: options.config,
    service: strategyService,
  })
  await app.register(executionProposalRoutes, {
    config: options.config,
    service: executionProposalService,
  })

  return app
}
