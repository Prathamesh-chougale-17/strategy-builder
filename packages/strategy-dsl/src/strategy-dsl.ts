import {
  ActionSchema,
  GuardrailsSchema,
  StrategyBranchesSchema,
  StrategyDefinitionBaseSchema,
  StrategyDefinitionSchema,
  TriggerSchema,
  collapseWhitespace,
  normalizeDecimalString,
  normalizeIdentifier,
} from '@strategy-builder/shared-domain'
import { z } from 'zod'

export const CURRENT_STRATEGY_DSL_VERSION = '1.0.0' as const
export const STRATEGY_DSL_VERSION_ALIASES = {
  '1': CURRENT_STRATEGY_DSL_VERSION,
  '1.0': CURRENT_STRATEGY_DSL_VERSION,
} as const

const operatorAliases: Readonly<Record<string, 'gt' | 'gte' | 'lt' | 'lte'>> = {
  '>': 'gt',
  '>=': 'gte',
  '<': 'lt',
  '<=': 'lte',
}

const numericInputSchema = z.union([z.string(), z.number()])

const StrategyActionInputSchema = z
  .object({
    type: z.string().trim().min(1),
    protocolId: z.string().trim().min(1),
    targetAssetId: z.string().trim().min(1),
  })
  .strict()

const StrategyDslInputSchema = z
  .object({
    version: z.union([z.string(), z.number()]),
    name: z.string().min(1),
    description: z.string().optional().or(z.literal('')),
    sourceAssetId: z.string().trim().min(1),
    trigger: z
      .object({
        kind: z.string().optional(),
        metricId: z.string().trim().min(1),
        operator: z.string().trim().min(1),
        threshold: numericInputSchema,
      })
      .strict(),
    branches: z
      .object({
        ifTrue: StrategyActionInputSchema,
        ifFalse: StrategyActionInputSchema,
      })
      .strict(),
    guardrails: z
      .object({
        maxSlippageBps: numericInputSchema,
        cooldownSeconds: numericInputSchema,
        minBalance: numericInputSchema,
        maxPositionSize: numericInputSchema,
      })
      .strict(),
  })
  .strict()

export const StrategyDslValidationIssueSchema = z.object({
  path: z.string(),
  code: z.string(),
  message: z.string(),
})

export const StrategyHashInputSchema = z.object({
  version: z.literal(CURRENT_STRATEGY_DSL_VERSION),
  sourceAssetId: StrategyDefinitionBaseSchema.shape.sourceAssetId,
  trigger: TriggerSchema,
  branches: StrategyBranchesSchema,
  guardrails: GuardrailsSchema,
})

export type StrategyDsl = z.infer<typeof StrategyDefinitionSchema>
export type StrategyHashInput = z.infer<typeof StrategyHashInputSchema>
export type StrategyDslValidationIssue = z.infer<typeof StrategyDslValidationIssueSchema>
export type StrategyDslValidationResult =
  | { success: true; data: StrategyDsl }
  | { success: false; errors: StrategyDslValidationIssue[] }

function normalizeVersion(version: number | string): string {
  const versionKey = collapseWhitespace(String(version))
  return STRATEGY_DSL_VERSION_ALIASES[versionKey as keyof typeof STRATEGY_DSL_VERSION_ALIASES] ?? versionKey
}

function normalizeIntegerField(value: number | string, fieldName: string): number {
  const numericValue = typeof value === 'number' ? value : Number.parseInt(collapseWhitespace(value), 10)

  if (!Number.isInteger(numericValue)) {
    throw new z.ZodError([
      {
        code: z.ZodIssueCode.custom,
        path: [fieldName],
        message: `${fieldName} must be an integer`,
      },
    ])
  }

  return numericValue
}

function normalizeDecimalField(value: number | string, fieldName: string): string {
  try {
    return normalizeDecimalString(value)
  } catch (error) {
    const message = error instanceof Error ? error.message : `${fieldName} must be a decimal string`
    throw new z.ZodError([
      {
        code: z.ZodIssueCode.custom,
        path: [fieldName],
        message,
      },
    ])
  }
}

function prefixZodError(error: z.ZodError, prefix: Array<string | number>): z.ZodError {
  return new z.ZodError(
    error.issues.map((issue) => ({
      ...issue,
      path: [...prefix, ...issue.path],
    })),
  )
}

function normalizeAction(
  input: z.infer<typeof StrategyActionInputSchema>,
  pathPrefix: Array<string | number>,
): z.infer<typeof ActionSchema> {
  try {
    return ActionSchema.parse({
      type: normalizeIdentifier(input.type),
      protocolId: normalizeIdentifier(input.protocolId),
      targetAssetId: normalizeIdentifier(input.targetAssetId),
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw prefixZodError(error, pathPrefix)
    }

    throw error
  }
}

function normalizeTrigger(input: z.infer<typeof StrategyDslInputSchema>['trigger']): z.infer<typeof TriggerSchema> {
  const normalizedOperatorInput = normalizeIdentifier(input.operator)

  try {
    return TriggerSchema.parse({
      kind: 'metric_threshold',
      metricId: normalizeIdentifier(input.metricId),
      operator: operatorAliases[normalizedOperatorInput] ?? normalizedOperatorInput,
      threshold: normalizeDecimalField(input.threshold, 'threshold'),
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw prefixZodError(error, ['trigger'])
    }

    throw error
  }
}

function normalizeGuardrails(input: z.infer<typeof StrategyDslInputSchema>['guardrails']): z.infer<typeof GuardrailsSchema> {
  try {
    return GuardrailsSchema.parse({
      maxSlippageBps: normalizeIntegerField(input.maxSlippageBps, 'maxSlippageBps'),
      cooldownSeconds: normalizeIntegerField(input.cooldownSeconds, 'cooldownSeconds'),
      minBalance: normalizeDecimalField(input.minBalance, 'minBalance'),
      maxPositionSize: normalizeDecimalField(input.maxPositionSize, 'maxPositionSize'),
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw prefixZodError(error, ['guardrails'])
    }

    throw error
  }
}

export function normalizeStrategyDsl(input: unknown): StrategyDsl {
  const parsed = StrategyDslInputSchema.parse(input)
  const normalized = {
    version: normalizeVersion(parsed.version),
    name: collapseWhitespace(parsed.name),
    description: parsed.description ? collapseWhitespace(parsed.description) : undefined,
    sourceAssetId: normalizeIdentifier(parsed.sourceAssetId),
    trigger: normalizeTrigger(parsed.trigger),
    branches: {
      ifTrue: normalizeAction(parsed.branches.ifTrue, ['branches', 'ifTrue']),
      ifFalse: normalizeAction(parsed.branches.ifFalse, ['branches', 'ifFalse']),
    },
    guardrails: normalizeGuardrails(parsed.guardrails),
  }

  return StrategyDefinitionSchema.parse(normalized)
}

export function createStrategyHashInput(strategy: StrategyDsl): StrategyHashInput {
  return StrategyHashInputSchema.parse({
    version: strategy.version,
    sourceAssetId: strategy.sourceAssetId,
    trigger: strategy.trigger,
    branches: strategy.branches,
    guardrails: strategy.guardrails,
  })
}

export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`
  }

  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(([, entryValue]) => entryValue !== undefined)
    const sortedEntries = entries.sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey))
    return `{${sortedEntries.map(([key, entryValue]) => `${JSON.stringify(key)}:${stableStringify(entryValue)}`).join(',')}}`
  }

  return JSON.stringify(value)
}

export function canonicalizeStrategyDslJson(input: unknown): string {
  return stableStringify(normalizeStrategyDsl(input))
}

export function isStrategyDslVersionSupported(version: number | string): boolean {
  return normalizeVersion(version) === CURRENT_STRATEGY_DSL_VERSION
}

export function formatStrategyDslIssues(error: z.ZodError): StrategyDslValidationIssue[] {
  return error.issues.map((issue) =>
    StrategyDslValidationIssueSchema.parse({
      path: issue.path.length > 0 ? issue.path.join('.') : '$',
      code: issue.code,
      message: issue.message,
    }),
  )
}

export function validateStrategyDsl(input: unknown): StrategyDslValidationResult {
  try {
    return {
      success: true,
      data: normalizeStrategyDsl(input),
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        errors: formatStrategyDslIssues(error),
      }
    }

    throw error
  }
}
