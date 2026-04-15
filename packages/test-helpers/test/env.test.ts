import { describe, expect, it } from 'vitest'

import { buildTestDatabaseUrl, withEnv } from '../src/index.js'

describe('test-helpers package', () => {
  it('temporarily overrides environment variables', async () => {
    process.env.TEST_HELPER_SENTINEL = 'before'

    await withEnv({ TEST_HELPER_SENTINEL: 'during' }, () => {
      expect(process.env.TEST_HELPER_SENTINEL).toBe('during')
    })

    expect(process.env.TEST_HELPER_SENTINEL).toBe('before')
  })

  it('builds a predictable Postgres URL', () => {
    expect(buildTestDatabaseUrl()).toBe('postgresql://strategy_builder:strategy_builder@127.0.0.1:5433/strategy_builder')
  })
})
