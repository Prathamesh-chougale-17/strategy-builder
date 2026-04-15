import type { AppLogger } from '@strategy-builder/logger'

import type { DatabaseProbe } from '../adapters/database.js'
import type { StrategyEvaluator } from '../evaluator/noop-evaluator.js'

export interface HeartbeatJob {
  getTickCount(): number
  start(): void
  stop(): Promise<void>
}

export interface HeartbeatJobOptions {
  database: DatabaseProbe
  evaluator: StrategyEvaluator
  heartbeatLogEvery: number
  logger: AppLogger
  pollIntervalMs: number
}

export function createHeartbeatJob(options: HeartbeatJobOptions): HeartbeatJob {
  let tickCount = 0
  let timer: NodeJS.Timeout | undefined

  const tick = async () => {
    tickCount += 1

    const database = await options.database.checkReadiness()
    if (database.status === 'down') {
      options.logger.warn(
        {
          tickCount,
          database,
        },
        'Skipping keeper evaluation because the database is not ready',
      )
      return
    }

    const summary = await options.evaluator.evaluate()

    options.logger.debug(
      {
        tickCount,
        summary,
      },
      'Keeper poll completed',
    )

    if (tickCount % options.heartbeatLogEvery === 0) {
      options.logger.info(
        {
          tickCount,
          pollIntervalMs: options.pollIntervalMs,
        },
        'Keeper heartbeat is healthy',
      )
    }
  }

  return {
    getTickCount() {
      return tickCount
    },
    start() {
      if (timer) {
        return
      }

      options.logger.info(
        {
          pollIntervalMs: options.pollIntervalMs,
        },
        'Starting keeper heartbeat job',
      )

      timer = setInterval(() => {
        void tick().catch((error) => {
          options.logger.error(
            {
              error: error instanceof Error ? error.message : 'Unknown heartbeat error',
              tickCount,
            },
            'Keeper heartbeat job failed',
          )
        })
      }, options.pollIntervalMs)
    },
    stop() {
      if (timer) {
        clearInterval(timer)
        timer = undefined
      }

      options.logger.info(
        {
          tickCount,
        },
        'Stopped keeper heartbeat job',
      )

      return Promise.resolve()
    },
  }
}
