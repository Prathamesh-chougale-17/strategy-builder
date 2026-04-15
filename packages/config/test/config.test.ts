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
    expect(config.API_ALLOWED_ORIGINS).toContain('http://localhost:5173')
    expect(config.API_RATE_LIMIT_MAX).toBe(300)
    expect(config.API_MUTATION_RATE_LIMIT_MAX).toBe(60)
    expect(config.API_BODY_LIMIT_BYTES).toBe(1_048_576)
    expect(config.DEPLOYMENT_STAGE).toBe('localnet')
    expect(config.VAULT_AUTOMATION_MODE).toBe('disabled')
    expect(config.UNATTENDED_AUTOMATION_ENABLED).toBe(false)
    expect(config.NODE_ENV).toBe('test')
  })

  it('parses staged API rollout settings', () => {
    const config = loadApiConfig({
      ...sharedEnv,
      DEPLOYMENT_STAGE: 'testnet',
      ALGO_NETWORK: 'testnet',
      API_ALLOWED_ORIGINS: 'https://app.example.test, https://ops.example.test',
      API_RATE_LIMIT_MAX: '120',
      API_RATE_LIMIT_WINDOW: '30 seconds',
      API_MUTATION_RATE_LIMIT_MAX: '20',
      API_BODY_LIMIT_BYTES: '32768',
      VAULT_AUTOMATION_MODE: 'dry_run',
    })

    expect(config.API_ALLOWED_ORIGINS).toEqual(['https://app.example.test', 'https://ops.example.test'])
    expect(config.API_RATE_LIMIT_MAX).toBe(120)
    expect(config.API_RATE_LIMIT_WINDOW).toBe('30 seconds')
    expect(config.API_MUTATION_RATE_LIMIT_MAX).toBe(20)
    expect(config.API_BODY_LIMIT_BYTES).toBe(32768)
    expect(config.DEPLOYMENT_STAGE).toBe('testnet')
    expect(config.VAULT_AUTOMATION_MODE).toBe('dry_run')
  })

  it('treats an empty optional controller app id as unset', () => {
    const config = loadApiConfig({
      ...sharedEnv,
      ALGO_CONTROLLER_APP_ID: '',
    })

    expect(config.ALGO_CONTROLLER_APP_ID).toBeUndefined()
    expect(config.ALGO_NETWORK).toBe('localnet')
  })

  it('builds a local database URL when env is omitted', () => {
    const config = loadApiConfig({})

    expect(config.API_HOST).toBe('0.0.0.0')
    expect(config.API_PORT).toBe(3100)
    expect(config.POSTGRES_HOST).toBe('127.0.0.1')
    expect(config.POSTGRES_PORT).toBe(5433)
    expect(config.POSTGRES_DB).toBe('strategy_builder')
    expect(config.POSTGRES_USER).toBe('strategy_builder')
    expect(config.POSTGRES_PASSWORD).toBe('strategy_builder')
    expect(config.DATABASE_URL).toBe(
      'postgresql://strategy_builder:strategy_builder@127.0.0.1:5433/strategy_builder',
    )
  })

  it('loads keeper config with defaults', () => {
    const config = loadKeeperConfig(sharedEnv)

    expect(config.KEEPER_POLL_INTERVAL_MS).toBe(30000)
    expect(config.KEEPER_HEARTBEAT_LOG_EVERY).toBe(10)
    expect(config.KEEPER_DRY_RUN).toBe(true)
    expect(config.KEEPER_ADAPTER_MODE).toBe('mock')
    expect(config.KEEPER_PROTOCOL_NETWORK).toBe('localnet')
    expect(config.KEEPER_PROPOSAL_TTL_SECONDS).toBe(3600)
    expect(config.KEEPER_MAX_METRIC_AGE_SECONDS).toBe(300)
    expect(config.KEEPER_MAX_QUOTE_AGE_SECONDS).toBe(120)
  })

  it('throws structured errors for invalid env', () => {
    expect(() => loadApiConfig({ ...sharedEnv, DATABASE_URL: 'not-a-url' })).toThrow(EnvValidationError)
  })

  it('fails closed when unattended automation is enabled', () => {
    expect(() =>
      loadApiConfig({
        ...sharedEnv,
        UNATTENDED_AUTOMATION_ENABLED: 'true',
      }),
    ).toThrow(EnvValidationError)
  })

  it('rejects mismatched API deployment stage and Algorand network', () => {
    expect(() =>
      loadApiConfig({
        ...sharedEnv,
        DEPLOYMENT_STAGE: 'testnet',
        ALGO_NETWORK: 'localnet',
      }),
    ).toThrow(EnvValidationError)
  })

  it('rejects unsafe MainNet API origin and vault automation combinations', () => {
    expect(() =>
      loadApiConfig({
        ...sharedEnv,
        DEPLOYMENT_STAGE: 'mainnet',
        ALGO_NETWORK: 'mainnet',
        API_ALLOWED_ORIGINS: '*',
        VAULT_AUTOMATION_MODE: 'dry_run',
      }),
    ).toThrow(EnvValidationError)
  })

  it('rejects MainNet keeper mock adapter configuration', () => {
    expect(() =>
      loadKeeperConfig({
        ...sharedEnv,
        DEPLOYMENT_STAGE: 'mainnet',
        KEEPER_PROTOCOL_NETWORK: 'mainnet',
        KEEPER_ADAPTER_MODE: 'mock',
      }),
    ).toThrow(EnvValidationError)
  })
})
