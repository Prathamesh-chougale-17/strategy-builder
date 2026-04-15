import { randomUUID } from 'node:crypto'

import type { ApiConfig } from '@strategy-builder/config'
import {
  ActionQuoteSchema,
  ActionSchema,
  ExecutionAuditEventSchema,
  ExecutionContractCallIntentSchema,
  ExecutionPreflightSchema,
  GuardrailsSchema,
  PreparedExecutionSchema,
  ProtocolActionIntentSchema,
  SupportedAssetIdSchema,
  SupportedProtocolIdSchema,
  type Action,
  type ExecutionAuditEvent,
  type PreparedExecution,
  type PrepareExecutionRequest,
  type SubmitExecutionResultRequest,
  type CancelExecutionSignatureRequest,
  type SupportedAssetId,
  type SupportedProtocolId,
} from '@strategy-builder/shared-domain'
import type { ProtocolAdapterRegistry } from '@strategy-builder/protocol-adapters'
import { z } from 'zod'

import { ConflictError, NotFoundError } from '../errors/app-error.js'
import { mapExecutionProposalDetail, mapExecutionProposalSummary, type ExecutionProposalDetailDto, type ExecutionProposalSummaryDto } from '../dto/execution-proposal.js'
import type { ExecutionAttemptRecord, ExecutionProposalDetailRecord, ExecutionProposalRepository } from '../repositories/execution-proposal-repository.js'
import type { ListExecutionProposalsQuery } from '../schemas/execution-proposal.js'
import type { Prisma } from '../../generated/prisma/client'

const ActionListSchema = z.array(ActionSchema).min(1).max(1)
const StoredExecutionIntentSchema = z.object({
  contractCall: ExecutionContractCallIntentSchema,
  protocolIntent: ProtocolActionIntentSchema,
})

const preparableProposalStatuses = new Set(['pending', 'prepared', 'awaiting_user_signature'])
const submittableAttemptStatuses = new Set(['prepared', 'awaiting_user_signature'])

export interface ExecutionProposalService {
  cancelSignature(id: string, request: CancelExecutionSignatureRequest): Promise<ExecutionProposalDetailDto>
  getById(id: string): Promise<ExecutionProposalDetailDto>
  list(filters: ListExecutionProposalsQuery): Promise<ExecutionProposalSummaryDto[]>
  prepare(id: string, request: PrepareExecutionRequest): Promise<PreparedExecution>
  submitResult(id: string, request: SubmitExecutionResultRequest): Promise<ExecutionProposalDetailDto>
}

export interface CreateExecutionProposalServiceOptions {
  config: ApiConfig
  protocolRegistry: ProtocolAdapterRegistry
  repository: ExecutionProposalRepository
}

function toJsonInput(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeStoredAuditTrail(value: unknown): ExecutionAuditEvent[] {
  if (!value) {
    return []
  }

  return z.array(ExecutionAuditEventSchema).parse(value)
}

function appendAuditEvent(
  existing: unknown,
  event: Omit<ExecutionAuditEvent, 'occurredAt'>,
  occurredAt: string,
): ExecutionAuditEvent[] {
  return [
    ...normalizeStoredAuditTrail(existing),
    {
      ...event,
      occurredAt,
    },
  ]
}

function ensureProposalExists(proposal: ExecutionProposalDetailRecord | null, id: string): ExecutionProposalDetailRecord {
  if (!proposal) {
    throw new NotFoundError(`Execution proposal ${id} was not found`)
  }

  return proposal
}

function ensureProposalNotExpired(proposal: ExecutionProposalDetailRecord, now: Date): void {
  if (proposal.expiresAt.getTime() <= now.getTime() && !['confirmed', 'cancelled', 'failed'].includes(proposal.status)) {
    throw new ConflictError(`Execution proposal ${proposal.id} is stale and cannot be executed`)
  }
}

function ensureWalletOwnsProposal(proposal: ExecutionProposalDetailRecord, walletAddress: string): void {
  if (proposal.strategy.owner.walletAddress !== walletAddress) {
    throw new ConflictError('Connected wallet does not own this strategy proposal')
  }
}

function parseSupportedAssetId(value: string): SupportedAssetId {
  return SupportedAssetIdSchema.parse(value) as SupportedAssetId
}

function parseSupportedProtocolId(value: string): SupportedProtocolId {
  return SupportedProtocolIdSchema.parse(value) as SupportedProtocolId
}

function getSingleAction(proposal: ExecutionProposalDetailRecord): Action {
  const actions = ActionListSchema.parse(proposal.actionJson)
  const action = actions[0]

  if (!action) {
    throw new ConflictError(`Execution proposal ${proposal.id} does not include a supported action`)
  }

  return action
}

function buildQuoteInput(proposal: ExecutionProposalDetailRecord) {
  if (!proposal.quoteSnapshot) {
    return undefined
  }

  const preflight = ExecutionPreflightSchema.parse(proposal.preflightJson)
  const quotePayload = proposal.quoteSnapshot.quotePayload
  const payloadFields = isRecord(quotePayload) ? quotePayload : {}

  return ActionQuoteSchema.parse({
    protocolId: proposal.quoteSnapshot.protocolId,
    sourceAssetId: proposal.quoteSnapshot.sourceAssetId,
    targetAssetId: proposal.quoteSnapshot.targetAssetId,
    quotedAt: proposal.quoteSnapshot.quotedAt.toISOString(),
    ...payloadFields,
    payload: quotePayload,
    ...(preflight.quote ? { quotedAt: preflight.quote.quotedAt } : {}),
  })
}

function createContractCallIntent(input: {
  appId?: number
  attemptId: string
  network: ApiConfig['ALGO_NETWORK']
  proposalId: string
}) {
  return ExecutionContractCallIntentSchema.parse({
    ...(input.appId ? { appId: input.appId } : {}),
    args: {
      name: `proposal:${input.proposalId}:attempt:${input.attemptId}`,
    },
    contractName: 'HelloWorld',
    method: 'hello',
    network: input.network,
    typedClient: 'HelloWorldClient',
  })
}

function createPreparedResponse(input: {
  auditTrail: ExecutionAuditEvent[]
  attempt: ExecutionAttemptRecord
  contractCall: z.infer<typeof ExecutionContractCallIntentSchema>
  expiresAt: Date
  preflight: z.infer<typeof ExecutionPreflightSchema>
  protocolIntent: z.infer<typeof ProtocolActionIntentSchema>
  proposalId: string
}) {
  if (!input.attempt.idempotencyKey || !input.attempt.preparedAt) {
    throw new ConflictError('Execution attempt is missing preparation metadata')
  }

  return PreparedExecutionSchema.parse({
    auditTrail: input.auditTrail,
    attempt: {
      id: input.attempt.id,
      status: input.attempt.status,
    },
    contractCall: input.contractCall,
    expiresAt: input.expiresAt.toISOString(),
    idempotencyKey: input.attempt.idempotencyKey,
    preparedAt: input.attempt.preparedAt.toISOString(),
    preflight: input.preflight,
    proposalId: input.proposalId,
    protocolIntent: input.protocolIntent,
    status: 'awaiting_user_signature',
  })
}

function assertAttemptBelongsToProposal(attempt: ExecutionAttemptRecord | undefined, proposalId: string, attemptId: string) {
  if (!attempt || attempt.proposalId !== proposalId) {
    throw new NotFoundError(`Execution attempt ${attemptId} was not found for proposal ${proposalId}`)
  }

  return attempt
}

export function createExecutionProposalService(options: CreateExecutionProposalServiceOptions): ExecutionProposalService {
  const { config, protocolRegistry, repository } = options

  return {
    async getById(id) {
      return mapExecutionProposalDetail(ensureProposalExists(await repository.findById(id), id))
    },

    async list(filters) {
      const proposals = await repository.list({
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.strategyId ? { strategyId: filters.strategyId } : {}),
      })
      return proposals.map(mapExecutionProposalSummary)
    },

    async prepare(id, request) {
      const now = new Date()
      const preparedAt = now.toISOString()
      const proposal = ensureProposalExists(await repository.findById(id), id)
      const idempotencyKey = request.idempotencyKey ?? `prepare:${proposal.id}:${request.walletAddress}`

      ensureWalletOwnsProposal(proposal, request.walletAddress)
      ensureProposalNotExpired(proposal, now)

      if (!preparableProposalStatuses.has(proposal.status)) {
        throw new ConflictError(`Execution proposal ${proposal.id} cannot be prepared from status ${proposal.status}`)
      }

      const existingAttempt = await repository.findAttemptByIdempotencyKey(idempotencyKey)
      if (existingAttempt) {
        if (existingAttempt.proposalId !== proposal.id) {
          throw new ConflictError('Execution preparation idempotency key is already used by another proposal')
        }

        const storedIntent = StoredExecutionIntentSchema.parse(existingAttempt.executionIntentJson)
        return createPreparedResponse({
          auditTrail: normalizeStoredAuditTrail(existingAttempt.auditTrailJson),
          attempt: existingAttempt,
          contractCall: storedIntent.contractCall,
          expiresAt: proposal.expiresAt,
          preflight: ExecutionPreflightSchema.parse(proposal.preflightJson),
          protocolIntent: storedIntent.protocolIntent,
          proposalId: proposal.id,
        })
      }

      const action = getSingleAction(proposal)
      const guardrails = GuardrailsSchema.parse(proposal.guardrailsJson)
      const preflight = ExecutionPreflightSchema.parse(proposal.preflightJson)
      const adapter = protocolRegistry.require(parseSupportedProtocolId(action.protocolId))
      const quote = buildQuoteInput(proposal)
      const protocolIntent = await adapter.buildIntent({
        action,
        createdAt: preparedAt,
        guardrails,
        ...(quote ? { quote } : {}),
        sourceAssetId: parseSupportedAssetId(proposal.strategy.sourceAssetId),
        walletAddress: request.walletAddress,
      })
      const attemptId = randomUUID()
      const contractCall = createContractCallIntent({
        ...(config.ALGO_CONTROLLER_APP_ID ? { appId: config.ALGO_CONTROLLER_APP_ID } : {}),
        attemptId,
        network: config.ALGO_NETWORK,
        proposalId: proposal.id,
      })
      const auditTrail = appendAuditEvent(
        undefined,
        {
          actor: 'api',
          message: 'Prepared adapter intent and typed client contract call for wallet review',
          metadata: {
            actionType: action.type,
            protocolId: action.protocolId,
          },
          status: 'prepared',
        },
        preparedAt,
      )
      const awaitingSignatureTrail = appendAuditEvent(
        auditTrail,
        {
          actor: 'api',
          message: 'Execution proposal is awaiting explicit user wallet signature',
          status: 'awaiting_user_signature',
        },
        preparedAt,
      )

      const attempt = await repository.createPreparedAttempt({
        attemptId,
        auditTrail: toJsonInput(awaitingSignatureTrail),
        executionIntent: toJsonInput({
          contractCall,
          protocolIntent,
        }),
        idempotencyKey,
        preparedAt: now,
        proposalId: proposal.id,
      })

      return createPreparedResponse({
        auditTrail: awaitingSignatureTrail,
        attempt,
        contractCall,
        expiresAt: proposal.expiresAt,
        preflight,
        protocolIntent,
        proposalId: proposal.id,
      })
    },

    async submitResult(id, request) {
      const now = new Date()
      const submittedAt = now.toISOString()
      const proposal = ensureProposalExists(await repository.findById(id), id)
      ensureProposalNotExpired(proposal, now)

      const attempt = assertAttemptBelongsToProposal(
        proposal.attempts.find((candidate) => candidate.id === request.attemptId),
        proposal.id,
        request.attemptId,
      )

      if (attempt.idempotencyKey !== request.idempotencyKey) {
        throw new ConflictError('Execution submission idempotency key does not match the prepared attempt')
      }

      if (attempt.status === 'submitted' || attempt.status === 'confirmed') {
        if (request.transactionIds.every((transactionId) => attempt.transactionIds.includes(transactionId))) {
          return mapExecutionProposalDetail(proposal)
        }

        throw new ConflictError(`Execution attempt ${attempt.id} has already been submitted with different transactions`)
      }

      if (!submittableAttemptStatuses.has(attempt.status)) {
        throw new ConflictError(`Execution attempt ${attempt.id} cannot be submitted from status ${attempt.status}`)
      }

      const status = request.confirmationRound !== undefined ? 'confirmed' : 'submitted'
      const auditTrail = appendAuditEvent(
        attempt.auditTrailJson,
        {
          actor: 'wallet_user',
          message:
            status === 'confirmed'
              ? 'User signed and submitted the transaction group; LocalNet confirmation was recorded'
              : 'User signed and submitted the transaction group',
          metadata: {
            transactionIds: request.transactionIds,
          },
          status,
        },
        submittedAt,
      )

      await repository.markAttemptSubmitted({
        attemptId: attempt.id,
        auditTrail: toJsonInput(auditTrail),
        ...(status === 'confirmed' ? { completedAt: now } : {}),
        ...(request.confirmationRound !== undefined ? { confirmationRound: request.confirmationRound } : {}),
        proposalId: proposal.id,
        ...(request.signedPayload !== undefined ? { signedPayload: toJsonInput(request.signedPayload) } : {}),
        status,
        submittedAt: now,
        transactionIds: request.transactionIds,
      })

      return mapExecutionProposalDetail(ensureProposalExists(await repository.findById(id), id))
    },

    async cancelSignature(id, request) {
      const now = new Date()
      const occurredAt = now.toISOString()
      const proposal = ensureProposalExists(await repository.findById(id), id)
      const attempt = assertAttemptBelongsToProposal(
        proposal.attempts.find((candidate) => candidate.id === request.attemptId),
        proposal.id,
        request.attemptId,
      )

      if (!['pending', 'prepared', 'awaiting_user_signature'].includes(attempt.status)) {
        throw new ConflictError(`Execution attempt ${attempt.id} cannot be cancelled from status ${attempt.status}`)
      }

      const auditTrail = appendAuditEvent(
        attempt.auditTrailJson,
        {
          actor: 'wallet_user',
          message: request.reason ?? 'User cancelled wallet signature',
          status: 'cancelled',
        },
        occurredAt,
      )

      await repository.markAttemptCancelled({
        attemptId: attempt.id,
        auditTrail: toJsonInput(auditTrail),
        completedAt: now,
        errorCode: 'USER_CANCELLED_SIGNATURE',
        errorMessage: request.reason ?? 'User cancelled wallet signature',
        proposalId: proposal.id,
      })

      return mapExecutionProposalDetail(ensureProposalExists(await repository.findById(id), id))
    },
  }
}
