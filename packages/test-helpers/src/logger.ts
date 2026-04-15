import { PassThrough } from 'node:stream'

import { createServiceLogger } from '@strategy-builder/logger'

export function createBufferedLogger(serviceName: string) {
  const stream = new PassThrough()
  let output = ''
  stream.on('data', (chunk: Buffer) => {
    output += chunk.toString('utf8')
  })

  return {
    logger: createServiceLogger({
      service: serviceName,
      level: 'debug',
      environment: 'test',
      destination: stream,
    }),
    readOutput: () => output.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>),
  }
}
