import { describe, expect, it, vi } from 'vitest'

import { createBufferedLogger } from '@strategy-builder/test-helpers'

import { createDatabaseClient } from '../src/plugins/database.js'

describe('API Postgres database adapter', () => {
  it('reports readiness when the database responds', async () => {
    const { logger } = createBufferedLogger('api-database-test')
    const prisma = {
      $queryRawUnsafe: vi.fn().mockResolvedValue({}),
      $disconnect: vi.fn().mockResolvedValue(undefined),
    }
    const database = createDatabaseClient('postgresql://strategy_builder:strategy_builder@127.0.0.1:5432/strategy_builder', logger, {
      createClient: () => prisma,
      now: vi.fn().mockReturnValueOnce(100).mockReturnValueOnce(108),
    })

    const readiness = await database.checkReadiness()

    expect(readiness).toMatchObject({
      status: 'up',
      latencyMs: 8,
    })
    expect(prisma.$queryRawUnsafe).toHaveBeenCalledWith('SELECT 1')

    await database.close()
    expect(prisma.$disconnect).toHaveBeenCalledOnce()
  })

  it('surfaces readiness failures without throwing', async () => {
    const { logger } = createBufferedLogger('api-database-test')
    const prisma = {
      $queryRawUnsafe: vi.fn().mockRejectedValue(new Error('connection refused')),
      $disconnect: vi.fn().mockResolvedValue(undefined),
    }
    const database = createDatabaseClient('postgresql://strategy_builder:strategy_builder@127.0.0.1:5432/strategy_builder', logger, {
      createClient: () => prisma,
      now: vi.fn().mockReturnValueOnce(10).mockReturnValueOnce(19),
    })

    const readiness = await database.checkReadiness()

    expect(readiness).toMatchObject({
      status: 'down',
      latencyMs: 9,
      error: 'connection refused',
    })
  })
})
