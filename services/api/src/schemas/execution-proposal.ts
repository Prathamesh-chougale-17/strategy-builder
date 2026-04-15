import {
  CancelExecutionSignatureRequestSchema,
  ExecutionProposalStatusSchema,
  PrepareExecutionRequestSchema,
  SubmitExecutionResultRequestSchema,
  type CancelExecutionSignatureRequest,
  type ExecutionProposalStatus,
  type PrepareExecutionRequest,
  type SubmitExecutionResultRequest,
} from '@strategy-builder/shared-domain'
import { z } from 'zod'

import { parseWithSchema } from '../lib/validation.js'

const ExecutionProposalIdParamsSchema = z
  .object({
    id: z.string().trim().min(1).max(120),
  })
  .strict()

const ListExecutionProposalsQuerySchema = z
  .object({
    strategyId: z.string().trim().min(1).max(120).optional(),
    status: ExecutionProposalStatusSchema.optional(),
  })
  .strict()

export interface ListExecutionProposalsQuery {
  strategyId?: string | undefined
  status?: ExecutionProposalStatus | undefined
}

export function parseExecutionProposalIdParams(input: unknown): { id: string } {
  return parseWithSchema(ExecutionProposalIdParamsSchema, input, 'params')
}

export function parseListExecutionProposalsQuery(input: unknown): ListExecutionProposalsQuery {
  return parseWithSchema(ListExecutionProposalsQuerySchema, input, 'query')
}

export function parsePrepareExecutionRequest(input: unknown): PrepareExecutionRequest {
  return parseWithSchema(PrepareExecutionRequestSchema, input, 'body')
}

export function parseSubmitExecutionResultRequest(input: unknown): SubmitExecutionResultRequest {
  return parseWithSchema(SubmitExecutionResultRequestSchema, input, 'body')
}

export function parseCancelExecutionSignatureRequest(input: unknown): CancelExecutionSignatureRequest {
  return parseWithSchema(CancelExecutionSignatureRequestSchema, input, 'body')
}
