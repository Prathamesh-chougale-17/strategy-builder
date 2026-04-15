import { afterEach, describe, expect, it, vi } from 'vitest'

import { createBufferedLogger } from '@strategy-builder/test-helpers'

import { createPollingWorker } from '../src/jobs/polling-worker.js'

describe('polling worker', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('runs immediately and keeps polling until stopped', async () => {
    vi.useFakeTimers()

    const runOnce = vi.fn().mockResolvedValue(undefined)
    const { logger } = createBufferedLogger('keeper-worker-test')
    const worker = createPollingWorker({
      intervalMs: 1000,
      jobName: 'strategy-evaluation',
      logger,
      runOnce,
    })

    worker.start()
    await vi.advanceTimersByTimeAsync(2200)

    expect(runOnce).toHaveBeenCalledTimes(3)

    await worker.stop()
    await vi.advanceTimersByTimeAsync(2000)

    expect(runOnce).toHaveBeenCalledTimes(3)
    expect(worker.getRunCount()).toBe(3)
  })

  it('logs failures and keeps running on subsequent ticks', async () => {
    vi.useFakeTimers()

    const runOnce = vi
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue(undefined)
      .mockResolvedValue(undefined)
    const { logger, readOutput } = createBufferedLogger('keeper-worker-test')
    const worker = createPollingWorker({
      intervalMs: 1000,
      jobName: 'strategy-evaluation',
      logger,
      runOnce,
    })

    worker.start()
    await vi.advanceTimersByTimeAsync(2200)
    await worker.stop()

    expect(runOnce).toHaveBeenCalledTimes(3)
    expect(readOutput()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          msg: 'Polling worker run failed',
          runCount: 1,
        }),
      ]),
    )
  })
})
