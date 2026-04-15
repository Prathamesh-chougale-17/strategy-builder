import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import { buildTestDatabaseUrl } from '@strategy-builder/test-helpers'
import { Pool } from 'pg'

import { seedRuntimeConfig } from '../../prisma/seed.js'
import { createPrismaClient, type ApiPrismaClient } from '../../src/lib/prisma.js'

const apiRoot = fileURLToPath(new URL('../../', import.meta.url))
const defaultTestDatabaseUrl = buildTestDatabaseUrl({
  database: 'strategy_builder_api_test',
})
let preparePromise: Promise<void> | null = null

const resetTablesSql = `
TRUNCATE TABLE
  "ExecutionAttempt",
  "QuoteSnapshot",
  "ExecutionProposal",
  "StrategyVersion",
  "Strategy",
  "WalletOwner",
  "SupportedProtocolConfig",
  "SupportedAssetConfig"
RESTART IDENTITY CASCADE;
`

function getCommandOutput(command: string, args: string[], env: NodeJS.ProcessEnv): string {
  const result = spawnSync(command, args, {
    cwd: apiRoot,
    env,
    encoding: 'utf8',
  })

  if (result.status === 0) {
    return [result.stdout, result.stderr].filter(Boolean).join('\n').trim()
  }

  throw new Error(
    [
      `Command failed: ${command} ${args.join(' ')}`,
      result.error?.message,
      result.stdout?.trim(),
      result.stderr?.trim(),
    ]
      .filter(Boolean)
      .join('\n'),
  )
}

async function executeSql(connectionString: string, sql: string): Promise<void> {
  const pool = new Pool({ connectionString })

  try {
    await pool.query(sql)
  } finally {
    await pool.end()
  }
}

function getAdminDatabaseUrl(): string {
  const url = new URL(getTestDatabaseUrl())
  url.pathname = '/postgres'
  return url.toString()
}

function getTestDatabaseName(): string {
  const databaseName = new URL(getTestDatabaseUrl()).pathname.replace(/^\//, '')

  if (!/^[a-zA-Z0-9_]+$/.test(databaseName)) {
    throw new Error(`Unsafe test database name: ${databaseName}`)
  }

  return databaseName
}

function runPrismaCommand(args: string[], envOverrides?: NodeJS.ProcessEnv): string {
  const env = {
    ...process.env,
    ...envOverrides,
  }

  if (process.platform === 'win32') {
    return getCommandOutput('cmd.exe', ['/d', '/s', '/c', `npm exec prisma -- ${args.join(' ')}`], env)
  }

  return getCommandOutput('npm', ['exec', 'prisma', '--', ...args], env)
}

export function getTestDatabaseUrl(): string {
  return process.env.TEST_DATABASE_URL ?? defaultTestDatabaseUrl
}

export function createTestPrismaClient(): ApiPrismaClient {
  return createPrismaClient(getTestDatabaseUrl())
}

export async function ensureTestDatabaseExists(): Promise<void> {
  const pool = new Pool({ connectionString: getAdminDatabaseUrl() })

  try {
    const databaseName = getTestDatabaseName()
    const existing = await pool.query<{ exists: boolean }>(
      'SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = $1) AS "exists"',
      [databaseName],
    )

    if (!existing.rows[0]?.exists) {
      await pool.query(`CREATE DATABASE "${databaseName}"`)
    }
  } finally {
    await pool.end()
  }
}

export async function resetTestDatabaseSchema(): Promise<void> {
  await executeSql(
    getTestDatabaseUrl(),
    `
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO CURRENT_USER;
GRANT ALL ON SCHEMA public TO public;
`,
  )
}

export async function resetTestData(): Promise<void> {
  await executeSql(getTestDatabaseUrl(), resetTablesSql)

  const prisma = createTestPrismaClient()
  try {
    await seedRuntimeConfig(prisma)
  } finally {
    await prisma.$disconnect()
  }
}

export async function prepareTestDatabase(): Promise<void> {
  preparePromise ??= (async () => {
    await ensureTestDatabaseExists()
    await resetTestDatabaseSchema()
    runPrismaCommand(['migrate', 'deploy', '--config', 'prisma.config.ts'], {
      DATABASE_URL: getTestDatabaseUrl(),
    })
    await resetTestData()
  })()

  await preparePromise
}

export function runMigrationSmokeCheck(): string {
  return runPrismaCommand(['migrate', 'status', '--config', 'prisma.config.ts'], {
    DATABASE_URL: getTestDatabaseUrl(),
  })
}
