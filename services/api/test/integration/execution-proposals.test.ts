import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'

import { PreparedExecutionSchema } from '@strategy-builder/shared-domain'

import { ExecutionProposalDetailDtoSchema, ExecutionProposalSummaryDtoSchema } from '../../src/dto/execution-proposal.js'
import { createExecutionProposalRepository } from '../../src/repositories/execution-proposal-repository.js'
import { createIntegrationTestApp } from '../support/app.js'
import { createPersistedExecutionProposal } from '../support/seed-data.js'
import { createTestPrismaClient, prepareTestDatabase, resetTestData } from '../support/database.js'
import { TEST_WALLET_ADDRESS } from '../support/fixtures.js'

const ErrorResponseSchema = z.object({
  requestId: z.string().trim().min(1),
  error: z.object({
    code: z.string().trim().min(1),
    message: z.string().trim().min(1),
  }),
})

describe('execution proposal persistence and routes', () => {
  let prisma = createTestPrismaClient()
  let harness: Awaited<ReturnType<typeof createIntegrationTestApp>>

  beforeAll(async () => {
    await prepareTestDatabase()
    prisma = createTestPrismaClient()
    harness = await createIntegrationTestApp()
  }, 20_000)

  beforeEach(async () => {
    await resetTestData()
  })

  afterAll(async () => {
    if (harness) {
      await harness.app.close()
    }
    await prisma.$disconnect()
  })

  it('filters execution proposals through the repository layer', async () => {
    const repository = createExecutionProposalRepository(prisma)
    const first = await createPersistedExecutionProposal(prisma, {
      status: 'pending',
    })
    await createPersistedExecutionProposal(prisma, {
      fixtureName: 'usdc-yield-floor',
      status: 'confirmed',
    })

    const pending = await repository.list({ status: 'pending' })
    const byStrategy = await repository.list({ strategyId: first.strategyId })

    expect(pending).toHaveLength(1)
    expect(pending[0]?.id).toBe(first.id)
    expect(byStrategy).toHaveLength(1)
    expect(byStrategy[0]?.id).toBe(first.id)
  })

  it('returns execution proposal summaries and detail payloads', async () => {
    const proposal = await createPersistedExecutionProposal(prisma, {
      status: 'confirmed',
    })
    const listResponse = await harness.app.inject({
      method: 'GET',
      url: `/execution-proposals?status=confirmed&strategyId=${proposal.strategyId}`,
    })
    const listBody = z.array(ExecutionProposalSummaryDtoSchema).parse(listResponse.json())
    const [summary] = listBody

    expect(listResponse.statusCode).toBe(200)
    expect(listBody).toHaveLength(1)
    expect(summary?.attemptCount).toBe(2)
    expect(summary?.status).toBe('confirmed')

    const detailResponse = await harness.app.inject({
      method: 'GET',
      url: `/execution-proposals/${proposal.id}`,
    })
    const detailBody = ExecutionProposalDetailDtoSchema.parse(detailResponse.json())

    expect(detailResponse.statusCode).toBe(200)
    expect(detailBody.id).toBe(proposal.id)
    expect(detailBody.quoteSnapshot).toBeDefined()
    expect(detailBody.quoteSnapshot?.protocolId).toBe('tinyman')
    expect(detailBody.attempts).toHaveLength(2)
    expect(detailBody.intendedActions[0]?.type).toBe('swap')
    expect(detailBody.preflight.checks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'cooldown',
          status: 'pass',
        }),
      ]),
    )
  })

  it('returns a typed 404 for unknown execution proposals', async () => {
    const response = await harness.app.inject({
      method: 'GET',
      url: '/execution-proposals/missing-proposal',
    })

    expect(response.statusCode).toBe(404)
    expect(ErrorResponseSchema.parse(response.json()).error.code).toBe('NOT_FOUND')
  })

  it('prepares a proposal with adapter intent and typed-client contract call metadata', async () => {
    const proposal = await createPersistedExecutionProposal(prisma)

    const response = await harness.app.inject({
      method: 'POST',
      url: `/execution-proposals/${proposal.id}/prepare`,
      payload: {
        idempotencyKey: 'prepare-test-key',
        walletAddress: TEST_WALLET_ADDRESS,
      },
    })
    const body = PreparedExecutionSchema.parse(response.json())

    expect(response.statusCode).toBe(200)
    expect(body.proposalId).toBe(proposal.id)
    expect(body.status).toBe('awaiting_user_signature')
    expect(body.protocolIntent.protocolId).toBe('tinyman')
    expect(body.contractCall.typedClient).toBe('HelloWorldClient')
    expect(body.contractCall.method).toBe('hello')
    expect(body.auditTrail.map((event) => event.status)).toEqual(['prepared', 'awaiting_user_signature'])

    const detailResponse = await harness.app.inject({
      method: 'GET',
      url: `/execution-proposals/${proposal.id}`,
    })
    const detailBody = ExecutionProposalDetailDtoSchema.parse(detailResponse.json())

    expect(detailBody.status).toBe('awaiting_user_signature')
    expect(detailBody.attempts[0]?.status).toBe('awaiting_user_signature')
    expect(detailBody.attempts[0]?.idempotencyKey).toBe('prepare-test-key')
  })

  it('returns the same prepared attempt for repeated idempotent prepare requests', async () => {
    const proposal = await createPersistedExecutionProposal(prisma)
    const payload = {
      idempotencyKey: 'prepare-idempotent-key',
      walletAddress: TEST_WALLET_ADDRESS,
    }

    const firstResponse = await harness.app.inject({
      method: 'POST',
      url: `/execution-proposals/${proposal.id}/prepare`,
      payload,
    })
    const secondResponse = await harness.app.inject({
      method: 'POST',
      url: `/execution-proposals/${proposal.id}/prepare`,
      payload,
    })
    const first = PreparedExecutionSchema.parse(firstResponse.json())
    const second = PreparedExecutionSchema.parse(secondResponse.json())

    expect(firstResponse.statusCode).toBe(200)
    expect(secondResponse.statusCode).toBe(200)
    expect(second.attempt.id).toBe(first.attempt.id)
    expect(second.contractCall.args.name).toBe(first.contractCall.args.name)
  })

  it('records confirmed submission results after user wallet signing', async () => {
    const proposal = await createPersistedExecutionProposal(prisma)
    const prepareResponse = await harness.app.inject({
      method: 'POST',
      url: `/execution-proposals/${proposal.id}/prepare`,
      payload: {
        idempotencyKey: 'prepare-for-submit',
        walletAddress: TEST_WALLET_ADDRESS,
      },
    })
    const prepared = PreparedExecutionSchema.parse(prepareResponse.json())

    const submitResponse = await harness.app.inject({
      method: 'POST',
      url: `/execution-proposals/${proposal.id}/submit`,
      payload: {
        attemptId: prepared.attempt.id,
        confirmationRound: 1234,
        idempotencyKey: prepared.idempotencyKey,
        transactionIds: ['TXID-CONFIRMED'],
      },
    })
    const detail = ExecutionProposalDetailDtoSchema.parse(submitResponse.json())

    expect(submitResponse.statusCode).toBe(200)
    expect(detail.status).toBe('confirmed')
    expect(detail.attempts[0]?.status).toBe('confirmed')
    expect(detail.attempts[0]?.confirmationRound).toBe(1234)
    expect(detail.attempts[0]?.transactionIds).toEqual(['TXID-CONFIRMED'])
  })

  it('records cancelled signature attempts without submitting transactions', async () => {
    const proposal = await createPersistedExecutionProposal(prisma)
    const prepareResponse = await harness.app.inject({
      method: 'POST',
      url: `/execution-proposals/${proposal.id}/prepare`,
      payload: {
        idempotencyKey: 'prepare-for-cancel',
        walletAddress: TEST_WALLET_ADDRESS,
      },
    })
    const prepared = PreparedExecutionSchema.parse(prepareResponse.json())

    const cancelResponse = await harness.app.inject({
      method: 'POST',
      url: `/execution-proposals/${proposal.id}/cancel-signature`,
      payload: {
        attemptId: prepared.attempt.id,
        reason: 'Wallet modal was closed by the user',
      },
    })
    const detail = ExecutionProposalDetailDtoSchema.parse(cancelResponse.json())

    expect(cancelResponse.statusCode).toBe(200)
    expect(detail.status).toBe('cancelled')
    expect(detail.attempts[0]?.status).toBe('cancelled')
    expect(detail.attempts[0]?.errorCode).toBe('USER_CANCELLED_SIGNATURE')
  })

  it('rejects stale proposal preparation', async () => {
    const proposal = await createPersistedExecutionProposal(prisma)
    await prisma.executionProposal.update({
      where: { id: proposal.id },
      data: {
        expiresAt: new Date(Date.now() - 1_000),
      },
    })

    const response = await harness.app.inject({
      method: 'POST',
      url: `/execution-proposals/${proposal.id}/prepare`,
      payload: {
        walletAddress: TEST_WALLET_ADDRESS,
      },
    })

    expect(response.statusCode).toBe(409)
    expect(ErrorResponseSchema.parse(response.json()).error.code).toBe('CONFLICT')
  })

  it('rejects preparation from a terminal proposal state', async () => {
    const proposal = await createPersistedExecutionProposal(prisma, {
      status: 'confirmed',
    })

    const response = await harness.app.inject({
      method: 'POST',
      url: `/execution-proposals/${proposal.id}/prepare`,
      payload: {
        walletAddress: TEST_WALLET_ADDRESS,
      },
    })

    expect(response.statusCode).toBe(409)
    expect(ErrorResponseSchema.parse(response.json()).error.code).toBe('CONFLICT')
  })
})
