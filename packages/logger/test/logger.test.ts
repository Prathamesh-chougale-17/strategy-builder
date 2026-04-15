import { PassThrough } from 'node:stream'

import { describe, expect, it } from 'vitest'

import { createServiceLogger } from '../src/index.js'

describe('logger package', () => {
  it('writes structured JSON logs with service metadata', async () => {
    const stream = new PassThrough()
    let output = ''
    stream.on('data', (chunk: Buffer) => {
      output += chunk.toString('utf8')
    })

    const logger = createServiceLogger({
      service: 'test-service',
      level: 'info',
      environment: 'test',
      destination: stream,
    })

    logger.info({ event: 'smoke-test' }, 'logger works')
    await new Promise<void>((resolve) => {
      setImmediate(resolve)
    })

    const parsed = JSON.parse(output.trim()) as Record<string, unknown>
    expect(parsed.service).toBe('test-service')
    expect(parsed.environment).toBe('test')
    expect(parsed.event).toBe('smoke-test')
    expect(parsed.msg).toBe('logger works')
  })
})
