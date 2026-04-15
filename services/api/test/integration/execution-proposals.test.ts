import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'

import { ExecutionProposalDetailDtoSchema, ExecutionProposalSummaryDtoSchema } from '../../src/dto/execution-proposal.js'
import { createExecutionProposalRepository } from '../../src/repositories/execution-proposal-repository.js'
import { createIntegrationTestApp } from '../support/app.js'
import { createPersistedExecutionProposal } from '../support/seed-data.js'
import { createTestPrismaClient, prepareTestDatabase, resetTestData } from '../support/database.js'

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
      status: 'pending_approval',
    })
    await createPersistedExecutionProposal(prisma, {
      fixtureName: 'usdc-yield-floor',
      status: 'approved',
    })

    const pending = await repository.list({ status: 'pending_approval' })
    const byStrategy = await repository.list({ strategyId: first.strategyId })

    expect(pending).toHaveLength(1)
    expect(pending[0]?.id).toBe(first.id)
    expect(byStrategy).toHaveLength(1)
    expect(byStrategy[0]?.id).toBe(first.id)
  })

  it('returns execution proposal summaries and detail payloads', async () => {
    const proposal = await createPersistedExecutionProposal(prisma, {
      status: 'approved',
    })
    const listResponse = await harness.app.inject({
      method: 'GET',
      url: `/execution-proposals?status=approved&strategyId=${proposal.strategyId}`,
    })
    const listBody = z.array(ExecutionProposalSummaryDtoSchema).parse(listResponse.json())
    const [summary] = listBody

    expect(listResponse.statusCode).toBe(200)
    expect(listBody).toHaveLength(1)
    expect(summary?.attemptCount).toBe(2)
    expect(summary?.status).toBe('approved')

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
})
