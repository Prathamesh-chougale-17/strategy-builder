import { z } from 'zod'

import { databaseEnvSchema, withDatabaseEnvDefaults } from './database.js'
import { addRolloutSafetyIssues, booleanFromStringSchema, parseEnv } from './base.js'

export const keeperEnvSchema = databaseEnvSchema
  .extend({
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
  .superRefine((config, ctx) => {
    addRolloutSafetyIssues(config, ctx)

    if (config.DEPLOYMENT_STAGE !== config.KEEPER_PROTOCOL_NETWORK) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['KEEPER_PROTOCOL_NETWORK'],
        message: 'KEEPER_PROTOCOL_NETWORK must match DEPLOYMENT_STAGE',
      })
    }

    if (config.DEPLOYMENT_STAGE === 'mainnet' && config.KEEPER_ADAPTER_MODE === 'mock') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['KEEPER_ADAPTER_MODE'],
        message: 'MainNet keeper runs cannot use mock protocol adapters',
      })
    }
  })

export type KeeperConfig = z.infer<typeof keeperEnvSchema>

export function loadKeeperConfig(rawEnv: Record<string, string | undefined>): KeeperConfig {
  return parseEnv('keeper', keeperEnvSchema, withDatabaseEnvDefaults(rawEnv))
}
