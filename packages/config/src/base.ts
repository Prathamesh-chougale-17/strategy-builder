import { z, type ZodTypeAny } from 'zod'

export const booleanFromStringSchema = z.preprocess((value) => {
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

export const DeploymentStageSchema = z.enum(['localnet', 'testnet', 'mainnet'])
export const VaultAutomationModeSchema = z.enum(['disabled', 'dry_run'])

export class EnvValidationError extends Error {
  public readonly issues: Array<{ path: string; message: string }>

  public constructor(serviceName: string, error: z.ZodError) {
    super(`Invalid environment for ${serviceName}`)
    this.name = 'EnvValidationError'
    this.issues = error.issues.map((issue) => ({
      path: issue.path.join('.') || '$',
      message: issue.message,
    }))
  }
}

export function parseEnv<TSchema extends ZodTypeAny>(
  serviceName: string,
  schema: TSchema,
  rawEnv: Record<string, string | undefined>,
): z.infer<TSchema> {
  const parsed = schema.safeParse(rawEnv)

  if (!parsed.success) {
    throw new EnvValidationError(serviceName, parsed.error)
  }

  return parsed.data as z.infer<TSchema>
}

const commonEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  DEPLOYMENT_STAGE: DeploymentStageSchema.default('localnet'),
  VAULT_AUTOMATION_MODE: VaultAutomationModeSchema.default('disabled'),
  UNATTENDED_AUTOMATION_ENABLED: booleanFromStringSchema.default(false),
})

export type CommonEnv = z.infer<typeof commonEnvSchema>
export { commonEnvSchema }

export function addRolloutSafetyIssues(config: CommonEnv, ctx: z.RefinementCtx): void {
  if (config.UNATTENDED_AUTOMATION_ENABLED) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['UNATTENDED_AUTOMATION_ENABLED'],
      message: 'Unattended automation is intentionally disabled in Phase 9',
    })
  }

  if (config.DEPLOYMENT_STAGE === 'mainnet' && config.VAULT_AUTOMATION_MODE !== 'disabled') {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['VAULT_AUTOMATION_MODE'],
      message: 'MainNet requires vault automation to remain disabled',
    })
  }
}
