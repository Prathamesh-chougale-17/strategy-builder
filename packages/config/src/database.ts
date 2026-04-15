import { z } from 'zod'

import { commonEnvSchema, parseEnv } from './base.js'

export const databaseEnvSchema = commonEnvSchema.extend({
  DATABASE_URL: z.string().url(),
  POSTGRES_HOST: z.string().trim().min(1).default('127.0.0.1'),
  POSTGRES_PORT: z.coerce.number().int().positive().default(5433),
  POSTGRES_DB: z.string().trim().min(1),
  POSTGRES_USER: z.string().trim().min(1),
  POSTGRES_PASSWORD: z.string().trim().min(1),
})

export type DatabaseConfig = z.infer<typeof databaseEnvSchema>

export function loadDatabaseConfig(rawEnv: Record<string, string | undefined>): DatabaseConfig {
  return parseEnv('database', databaseEnvSchema, rawEnv)
}
