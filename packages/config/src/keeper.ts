import { z } from 'zod'

import { databaseEnvSchema } from './database.js'
import { parseEnv } from './base.js'

export const keeperEnvSchema = databaseEnvSchema.extend({
  KEEPER_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(30000),
  KEEPER_HEARTBEAT_LOG_EVERY: z.coerce.number().int().positive().default(10),
})

export type KeeperConfig = z.infer<typeof keeperEnvSchema>

export function loadKeeperConfig(rawEnv: Record<string, string | undefined>): KeeperConfig {
  return parseEnv('keeper', keeperEnvSchema, rawEnv)
}
