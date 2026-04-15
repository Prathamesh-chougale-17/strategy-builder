export function registerGracefulShutdown(
  shutdown: (signal: NodeJS.Signals) => Promise<void>,
  signals: readonly NodeJS.Signals[] = ['SIGINT', 'SIGTERM'],
): void {
  let shuttingDown = false

  for (const signal of signals) {
    process.once(signal, () => {
      if (shuttingDown) {
        return
      }

      shuttingDown = true
      void shutdown(signal).catch((error) => {
        console.error('Keeper shutdown failed', error)
        process.exitCode = 1
      })
    })
  }
}
