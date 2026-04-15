import type { AppLogger } from '@strategy-builder/logger'

import type { ApiPrismaClient } from '../lib/prisma.js'
import { createPrismaClient } from '../lib/prisma.js'

export interface DatabaseReadiness {
  status: 'up' | 'down'
  checkedAt: string
  latencyMs: number
  error?: string
}

export interface DatabaseClient {
  prisma: ApiPrismaClient
  checkReadiness(): Promise<DatabaseReadiness>
  close(): Promise<void>
}

interface PrismaClientLike {
  $disconnect(): Promise<void>
  $queryRawUnsafe(query: string): Promise<unknown>
}

interface CreateDatabaseDependencies {
  createClient?: (connectionString: string) => PrismaClientLike
  now?: () => number
}

export function createDatabaseClient(
  connectionString: string,
  logger: AppLogger,
  dependencies?: CreateDatabaseDependencies,
): DatabaseClient {
  const prisma = (dependencies?.createClient?.(connectionString) ??
    createPrismaClient(connectionString)) as ApiPrismaClient & PrismaClientLike
  const now = dependencies?.now ?? Date.now

  return {
    prisma,
    async checkReadiness(): Promise<DatabaseReadiness> {
      const startedAt = now()

      try {
        await prisma.$queryRawUnsafe('SELECT 1')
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
          'Database readiness check failed',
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
      await prisma.$disconnect()
    },
  }
}
