import { z } from 'zod'

import { databaseEnvSchema, withDatabaseEnvDefaults } from './database.js'
import { parseEnv } from './base.js'

export const apiEnvSchema = databaseEnvSchema.extend({
  API_HOST: z.string().trim().min(1).default('0.0.0.0'),
  API_PORT: z.coerce.number().int().positive().default(3100),
})

export type ApiConfig = z.infer<typeof apiEnvSchema>

export function loadApiConfig(rawEnv: Record<string, string | undefined>): ApiConfig {
  return parseEnv('api', apiEnvSchema, withDatabaseEnvDefaults(rawEnv))
}
