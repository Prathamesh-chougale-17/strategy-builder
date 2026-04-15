import { AlgorandAddressSchema, StrategyStatusSchema, type StrategyStatus } from '@strategy-builder/shared-domain'
import { canonicalizeStrategyDslJson, validateStrategyDsl, type StrategyDsl, type StrategyDslValidationIssue } from '@strategy-builder/strategy-dsl'
import { z } from 'zod'

import { RequestValidationError, type ErrorDetail } from '../errors/app-error.js'
import { createStrategyHash } from '../lib/strategy-hash.js'
import { parseWithSchema } from '../lib/validation.js'

const StrategyIdParamsSchema = z
  .object({
    id: z.string().trim().min(1).max(120),
  })
  .strict()

const ListStrategiesQuerySchema = z
  .object({
    status: StrategyStatusSchema.optional(),
  })
  .strict()

const CreateStrategyEnvelopeSchema = z
  .object({
    walletAddress: AlgorandAddressSchema,
    definition: z.unknown(),
    status: StrategyStatusSchema.optional(),
  })
  .strict()

const UpdateStrategyEnvelopeSchema = z
  .object({
    walletAddress: AlgorandAddressSchema.optional(),
    definition: z.unknown(),
  })
  .strict()

export interface CreateStrategyInput {
  walletAddress: string
  status: StrategyStatus
  definition: StrategyDsl
  canonicalJson: string
  strategyHash: string
}

export interface UpdateStrategyInput {
  walletAddress?: string | undefined
  definition: StrategyDsl
  canonicalJson: string
  strategyHash: string
}

function formatStrategyDslDetails(errors: StrategyDslValidationIssue[]): ErrorDetail[] {
  return errors.map((issue) => ({
    path: issue.path === '$' ? 'definition' : `definition.${issue.path}`,
    code: issue.code,
    message: issue.message,
  }))
}

function parseStrategyDefinition(value: unknown): {
  canonicalJson: string
  definition: StrategyDsl
  strategyHash: string
} {
  const validation = validateStrategyDsl(value)

  if (!validation.success) {
    throw new RequestValidationError('Invalid strategy definition', formatStrategyDslDetails(validation.errors))
  }

  return {
    canonicalJson: canonicalizeStrategyDslJson(validation.data),
    definition: validation.data,
    strategyHash: createStrategyHash(validation.data),
  }
}

export function parseStrategyIdParams(input: unknown): { id: string } {
  return parseWithSchema(StrategyIdParamsSchema, input, 'params')
}

export function parseListStrategiesQuery(input: unknown): { status?: StrategyStatus | undefined } {
  return parseWithSchema(ListStrategiesQuerySchema, input, 'query')
}

export function parseCreateStrategyBody(input: unknown): CreateStrategyInput {
  const body = parseWithSchema(CreateStrategyEnvelopeSchema, input, 'body')
  const definition = parseStrategyDefinition(body.definition)

  return {
    walletAddress: body.walletAddress,
    status: body.status ?? 'active',
    definition: definition.definition,
    canonicalJson: definition.canonicalJson,
    strategyHash: definition.strategyHash,
  }
}

export function parseUpdateStrategyBody(input: unknown): UpdateStrategyInput {
  const body = parseWithSchema(UpdateStrategyEnvelopeSchema, input, 'body')
  const definition = parseStrategyDefinition(body.definition)

  return {
    walletAddress: body.walletAddress,
    definition: definition.definition,
    canonicalJson: definition.canonicalJson,
    strategyHash: definition.strategyHash,
  }
}
