import { z, type ZodTypeAny } from 'zod'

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
})

export type CommonEnv = z.infer<typeof commonEnvSchema>
export { commonEnvSchema }
