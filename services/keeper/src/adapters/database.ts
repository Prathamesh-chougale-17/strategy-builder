import { Pool } from 'pg'
import type { AppLogger } from '@strategy-builder/logger'

export interface DatabaseReadiness {
  status: 'up' | 'down'
  checkedAt: string
  latencyMs: number
  error?: string
}

export interface DatabaseProbe {
  checkReadiness(): Promise<DatabaseReadiness>
  close(): Promise<void>
}

interface PoolLike {
  query(sql: string): Promise<unknown>
  end(): Promise<void>
}

interface CreateKeeperDatabaseProbeDependencies {
  createPool?: (connectionString: string) => PoolLike
  now?: () => number
}

export function createKeeperDatabaseProbe(
  connectionString: string,
  logger: AppLogger,
  dependencies?: CreateKeeperDatabaseProbeDependencies,
): DatabaseProbe {
  const pool =
    dependencies?.createPool?.(connectionString) ??
    new Pool({
      connectionString,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      max: 5,
    })
  const now = dependencies?.now ?? Date.now

  return {
    async checkReadiness(): Promise<DatabaseReadiness> {
      const startedAt = now()

      try {
        await pool.query('select 1')
        const latencyMs = now() - startedAt

        return {
          status: 'up',
          checkedAt: new Date().toISOString(),
          latencyMs,
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown database error'
        const latencyMs = now() - startedAt

        logger.warn(
          {
            error: message,
            latencyMs,
          },
          'Keeper database readiness check failed',
        )

        return {
          status: 'down',
          checkedAt: new Date().toISOString(),
          latencyMs,
          error: message,
        }
      }
    },
    async close(): Promise<void> {
      await pool.end()
    },
  }
}
