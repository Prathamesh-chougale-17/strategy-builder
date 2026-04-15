import type { AppLogger } from '@strategy-builder/logger'

import { createKeeperPrismaClient, type KeeperPrismaClient } from '../lib/prisma.js'

export interface DatabaseReadiness {
  status: 'up' | 'down'
  checkedAt: string
  latencyMs: number
  error?: string
}

export interface KeeperDatabaseClient {
  prisma: KeeperPrismaClient
  checkReadiness(): Promise<DatabaseReadiness>
  close(): Promise<void>
}

interface PrismaClientLike {
  $disconnect(): Promise<void>
  $queryRawUnsafe(query: string): Promise<unknown>
}

interface CreateKeeperDatabaseClientDependencies {
  createClient?: (connectionString: string) => PrismaClientLike
  now?: () => number
}

export function createKeeperDatabaseClient(
  connectionString: string,
  logger: AppLogger,
  dependencies?: CreateKeeperDatabaseClientDependencies,
): KeeperDatabaseClient {
  const prisma = (dependencies?.createClient?.(connectionString) ??
    createKeeperPrismaClient(connectionString)) as KeeperPrismaClient & PrismaClientLike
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
      await prisma.$disconnect()
    },
  }
}
