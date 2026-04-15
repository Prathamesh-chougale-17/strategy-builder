import { afterEach, describe, expect, it, vi } from 'vitest'

import { createBufferedLogger } from '@strategy-builder/test-helpers'

import { createHeartbeatJob } from '../src/jobs/heartbeat.js'

describe('keeper heartbeat job', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('polls on the configured interval and stops cleanly', async () => {
    vi.useFakeTimers()

    const { logger } = createBufferedLogger('keeper-test')
    const database = {
      checkReadiness: vi.fn().mockResolvedValue({
        status: 'up',
        checkedAt: new Date().toISOString(),
        latencyMs: 2,
      }),
      close: vi.fn().mockResolvedValue(undefined),
    }
    const evaluator = {
      evaluate: vi.fn().mockResolvedValue({
        evaluatedStrategies: 0,
        executionProposalsCreated: 0,
        mode: 'noop' as const,
      }),
    }
    const job = createHeartbeatJob({
      database,
      evaluator,
      heartbeatLogEvery: 2,
      logger,
      pollIntervalMs: 1000,
    })

    job.start()
    await vi.advanceTimersByTimeAsync(2500)

    expect(job.getTickCount()).toBe(2)
    expect(database.checkReadiness).toHaveBeenCalledTimes(2)
    expect(evaluator.evaluate).toHaveBeenCalledTimes(2)

    await job.stop()
    await vi.advanceTimersByTimeAsync(2000)

    expect(database.checkReadiness).toHaveBeenCalledTimes(2)
  })
})
