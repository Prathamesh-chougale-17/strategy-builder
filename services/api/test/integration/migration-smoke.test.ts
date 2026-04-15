import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createTestPrismaClient, prepareTestDatabase } from '../support/database.js'

describe('API database migrations', () => {
  let prisma = createTestPrismaClient()

  beforeAll(async () => {
    await prepareTestDatabase()
    prisma = createTestPrismaClient()
  }, 20_000)

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it(
    'applies the schema and seeds runtime configuration',
    async () => {
    const tables = await prisma.$queryRawUnsafe<Array<{ table_name: string }>>(
      `
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
        ORDER BY table_name ASC
      `,
    )

    expect(tables.map((table: { table_name: string }) => table.table_name)).toEqual(
      expect.arrayContaining([
        'ExecutionAttempt',
        'ExecutionProposal',
        'QuoteSnapshot',
        'Strategy',
        'StrategyVersion',
        'SupportedAssetConfig',
        'SupportedProtocolConfig',
        'WalletOwner',
      ]),
    )
    expect(await prisma.supportedAssetConfig.count()).toBeGreaterThan(0)
    expect(await prisma.supportedProtocolConfig.count()).toBeGreaterThan(0)
    const migrationRows = await prisma.$queryRawUnsafe<Array<{ migration_name: string }>>(
      'SELECT migration_name FROM "_prisma_migrations" ORDER BY finished_at DESC',
    )
    expect(migrationRows.map((row: { migration_name: string }) => row.migration_name)).toContain('20260415014827_init')
    },
    15_000,
  )
})
