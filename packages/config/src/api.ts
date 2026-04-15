import { z } from 'zod'

import { databaseEnvSchema, withDatabaseEnvDefaults } from './database.js'
import { addRolloutSafetyIssues, parseEnv } from './base.js'

const localFrontendOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
] as const

const allowedOriginSchema = z.string().trim().min(1).refine(
  (value) => {
    if (value === '*') {
      return true
    }

    return z.string().url().safeParse(value).success
  },
  {
    message: 'Origin must be a URL or *',
  },
)

const allowedOriginsSchema = z.preprocess((value) => {
  if (typeof value === 'undefined' || value === '') {
    return [...localFrontendOrigins]
  }

  if (typeof value === 'string') {
    return value
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  }

  return value
}, z.array(allowedOriginSchema).min(1))

export const apiEnvSchema = databaseEnvSchema
  .extend({
    ALGO_CONTROLLER_APP_ID: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.number().int().positive().optional(),
    ),
    ALGO_NETWORK: z.enum(['localnet', 'testnet', 'mainnet']).default('localnet'),
    API_HOST: z.string().trim().min(1).default('0.0.0.0'),
    API_PORT: z.coerce.number().int().positive().default(3100),
    API_ALLOWED_ORIGINS: allowedOriginsSchema,
    API_RATE_LIMIT_MAX: z.coerce.number().int().positive().max(10_000).default(300),
    API_RATE_LIMIT_WINDOW: z.string().trim().min(1).default('1 minute'),
    API_MUTATION_RATE_LIMIT_MAX: z.coerce.number().int().positive().max(1_000).default(60),
    API_BODY_LIMIT_BYTES: z.coerce.number().int().min(1024).max(1_048_576).default(1_048_576),
  })
  .superRefine((config, ctx) => {
    addRolloutSafetyIssues(config, ctx)

    if (config.DEPLOYMENT_STAGE !== config.ALGO_NETWORK) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ALGO_NETWORK'],
        message: 'ALGO_NETWORK must match DEPLOYMENT_STAGE',
      })
    }

    if (config.DEPLOYMENT_STAGE === 'mainnet' && config.API_ALLOWED_ORIGINS.includes('*')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['API_ALLOWED_ORIGINS'],
        message: 'MainNet requires explicit API_ALLOWED_ORIGINS',
      })
    }
  })

export type ApiConfig = z.infer<typeof apiEnvSchema>

export function loadApiConfig(rawEnv: Record<string, string | undefined>): ApiConfig {
  return parseEnv('api', apiEnvSchema, withDatabaseEnvDefaults(rawEnv))
}
