export function withEnv<T>(
  nextEnv: Record<string, string | undefined>,
  run: () => T | Promise<T>,
): Promise<T> | T {
  const previousEnv = new Map<string, string | undefined>()

  for (const [key, value] of Object.entries(nextEnv)) {
    previousEnv.set(key, process.env[key])
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }

  const restore = () => {
    for (const [key, value] of previousEnv.entries()) {
      if (value === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = value
      }
    }
  }

  try {
    const result = run()
    if (result instanceof Promise) {
      return result.finally(restore)
    }

    restore()
    return result
  } catch (error) {
    restore()
    throw error
  }
}
