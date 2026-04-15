import { z } from 'zod'

import { commonEnvSchema, parseEnv } from './base.js'

const defaultDatabaseEnv = {
  POSTGRES_HOST: '127.0.0.1',
  POSTGRES_PORT: '5433',
  POSTGRES_DB: 'strategy_builder',
  POSTGRES_USER: 'strategy_builder',
  POSTGRES_PASSWORD: 'strategy_builder',
} as const

export const databaseEnvSchema = commonEnvSchema.extend({
  DATABASE_URL: z.string().url(),
  POSTGRES_HOST: z.string().trim().min(1).default('127.0.0.1'),
  POSTGRES_PORT: z.coerce.number().int().positive().default(5433),
  POSTGRES_DB: z.string().trim().min(1),
  POSTGRES_USER: z.string().trim().min(1),
  POSTGRES_PASSWORD: z.string().trim().min(1),
})

export type DatabaseConfig = z.infer<typeof databaseEnvSchema>

export function withDatabaseEnvDefaults(rawEnv: Record<string, string | undefined>): Record<string, string | undefined> {
  const normalizedEnv = {
    ...rawEnv,
    POSTGRES_HOST: rawEnv.POSTGRES_HOST?.trim() || defaultDatabaseEnv.POSTGRES_HOST,
    POSTGRES_PORT: rawEnv.POSTGRES_PORT?.trim() || defaultDatabaseEnv.POSTGRES_PORT,
    POSTGRES_DB: rawEnv.POSTGRES_DB?.trim() || defaultDatabaseEnv.POSTGRES_DB,
    POSTGRES_USER: rawEnv.POSTGRES_USER?.trim() || defaultDatabaseEnv.POSTGRES_USER,
    POSTGRES_PASSWORD: rawEnv.POSTGRES_PASSWORD?.trim() || defaultDatabaseEnv.POSTGRES_PASSWORD,
  }

  return {
    ...normalizedEnv,
    DATABASE_URL:
      rawEnv.DATABASE_URL ??
      `postgresql://${encodeURIComponent(normalizedEnv.POSTGRES_USER)}:${encodeURIComponent(normalizedEnv.POSTGRES_PASSWORD)}@${normalizedEnv.POSTGRES_HOST}:${normalizedEnv.POSTGRES_PORT}/${encodeURIComponent(normalizedEnv.POSTGRES_DB)}`,
  }
}

export function loadDatabaseConfig(rawEnv: Record<string, string | undefined>): DatabaseConfig {
  return parseEnv('database', databaseEnvSchema, withDatabaseEnvDefaults(rawEnv))
}
