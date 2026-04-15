import { z } from 'zod'

import { databaseEnvSchema, withDatabaseEnvDefaults } from './database.js'
import { parseEnv } from './base.js'

const booleanFromStringSchema = z.preprocess((value) => {
  if (typeof value === 'boolean') {
    return value
  }

  if (typeof value === 'string') {
    const normalizedValue = value.trim().toLowerCase()

    if (normalizedValue === 'true') {
      return true
    }

    if (normalizedValue === 'false') {
      return false
    }
  }

  return value
}, z.boolean())

export const keeperEnvSchema = databaseEnvSchema.extend({
  KEEPER_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(30000),
  KEEPER_HEARTBEAT_LOG_EVERY: z.coerce.number().int().positive().default(10),
  KEEPER_DRY_RUN: booleanFromStringSchema.default(true),
  KEEPER_ADAPTER_MODE: z.enum(['mock', 'real']).default('mock'),
  KEEPER_PROTOCOL_NETWORK: z.enum(['localnet', 'testnet', 'mainnet']).default('localnet'),
  KEEPER_PROPOSAL_TTL_SECONDS: z.coerce.number().int().positive().default(3600),
  KEEPER_MAX_METRIC_AGE_SECONDS: z.coerce.number().int().positive().default(300),
  KEEPER_MAX_QUOTE_AGE_SECONDS: z.coerce.number().int().positive().default(120),
  KEEPER_INPUT_FIXTURES_PATH: z.string().trim().min(1).default('services/keeper/examples/local-inputs.json'),
})

export type KeeperConfig = z.infer<typeof keeperEnvSchema>

export function loadKeeperConfig(rawEnv: Record<string, string | undefined>): KeeperConfig {
  return parseEnv('keeper', keeperEnvSchema, withDatabaseEnvDefaults(rawEnv))
}
