import { describe, expect, it } from 'vitest'

import { EnvValidationError, loadApiConfig, loadKeeperConfig } from '../src/index.js'

const sharedEnv = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'debug',
  DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:5433/strategy_builder',
  POSTGRES_HOST: '127.0.0.1',
  POSTGRES_PORT: '5433',
  POSTGRES_DB: 'strategy_builder',
  POSTGRES_USER: 'postgres',
  POSTGRES_PASSWORD: 'postgres',
}

describe('config package', () => {
  it('loads API config with defaults', () => {
    const config = loadApiConfig(sharedEnv)

    expect(config.API_HOST).toBe('0.0.0.0')
    expect(config.API_PORT).toBe(3100)
    expect(config.NODE_ENV).toBe('test')
  })

  it('loads keeper config with defaults', () => {
    const config = loadKeeperConfig(sharedEnv)

    expect(config.KEEPER_POLL_INTERVAL_MS).toBe(30000)
    expect(config.KEEPER_HEARTBEAT_LOG_EVERY).toBe(10)
  })

  it('throws structured errors for invalid env', () => {
    expect(() => loadApiConfig({ ...sharedEnv, DATABASE_URL: 'not-a-url' })).toThrow(EnvValidationError)
  })
})
