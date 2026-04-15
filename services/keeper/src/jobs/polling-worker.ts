import type { AppLogger } from '@strategy-builder/logger'

export interface PollingWorker {
  getRunCount(): number
  start(): void
  stop(): Promise<void>
}

export interface PollingWorkerOptions {
  intervalMs: number
  jobName: string
  logger: AppLogger
  runOnce(): Promise<void>
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup()
      resolve()
    }, ms)

    const onAbort = () => {
      cleanup()
      reject(new Error('Polling worker stopped'))
    }

    const cleanup = () => {
      clearTimeout(timeout)
      signal.removeEventListener('abort', onAbort)
    }

    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export function createPollingWorker(options: PollingWorkerOptions): PollingWorker {
  let abortController: AbortController | undefined
  let runCount = 0
  let workerPromise: Promise<void> | undefined

  async function loop(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const startedAt = Date.now()
      runCount += 1

      try {
        await options.runOnce()
      } catch (error) {
        options.logger.error(
          {
            error: error instanceof Error ? error.message : 'Unknown polling worker error',
            jobName: options.jobName,
            runCount,
          },
          'Polling worker run failed',
        )
      }

      const elapsedMs = Date.now() - startedAt
      const delayMs = Math.max(0, options.intervalMs - elapsedMs)

      try {
        await sleep(delayMs, signal)
      } catch {
        break
      }
    }
  }

  return {
    getRunCount() {
      return runCount
    },
    start() {
      if (workerPromise) {
        return
      }

      abortController = new AbortController()
      options.logger.info(
        {
          intervalMs: options.intervalMs,
          jobName: options.jobName,
        },
        'Starting polling worker',
      )
      workerPromise = loop(abortController.signal)
    },
    async stop(): Promise<void> {
      abortController?.abort()
      await workerPromise
      workerPromise = undefined
      abortController = undefined

      options.logger.info(
        {
          jobName: options.jobName,
          runCount,
        },
        'Stopped polling worker',
      )
    },
  }
}
