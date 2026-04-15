import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'

import { StrategyDetailDtoSchema, StrategySummaryDtoSchema } from '../../src/dto/strategy.js'
import { createIntegrationTestApp } from '../support/app.js'
import { createStrategyRequestBody, loadStrategyFixture, TEST_WALLET_ADDRESS } from '../support/fixtures.js'
import { createTestPrismaClient, prepareTestDatabase, resetTestData } from '../support/database.js'

const ErrorResponseSchema = z.object({
  requestId: z.string().trim().min(1),
  error: z.object({
    code: z.string().trim().min(1),
    message: z.string().trim().min(1),
    details: z
      .array(
        z.object({
          path: z.string().trim().min(1),
          code: z.string().trim().min(1),
          message: z.string().trim().min(1),
        }),
      )
      .optional(),
  }),
})

describe('strategy routes', () => {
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

  it('creates, reads, updates, pauses, and unpauses a strategy', async () => {
    const createPayload = createStrategyRequestBody('algo-price-hedge')
    const createResponse = await harness.app.inject({
      method: 'POST',
      url: '/strategies',
      headers: {
        'x-request-id': 'strategy-create-request',
      },
      payload: createPayload,
    })
    const created = StrategyDetailDtoSchema.parse(createResponse.json())

    expect(createResponse.statusCode).toBe(201)
    expect(createResponse.headers['x-request-id']).toBe('strategy-create-request')
    expect(created.status).toBe('active')
    expect(created.currentVersionNumber).toBe(1)
    expect(created.owner.walletAddress).toBe(TEST_WALLET_ADDRESS)

    const listResponse = await harness.app.inject({
      method: 'GET',
      url: '/strategies',
    })
    expect(listResponse.statusCode).toBe(200)
    expect(z.array(StrategySummaryDtoSchema).parse(listResponse.json())).toHaveLength(1)

    const detailResponse = await harness.app.inject({
      method: 'GET',
      url: `/strategies/${created.id}`,
    })
    const detail = StrategyDetailDtoSchema.parse(detailResponse.json())
    expect(detailResponse.statusCode).toBe(200)
    expect(detail.definition.name).toBe(loadStrategyFixture('algo-price-hedge').name)

    const updatedDefinition = loadStrategyFixture('algo-price-hedge')
    updatedDefinition.name = 'ALGO hedge with longer cooldown'
    updatedDefinition.guardrails.cooldownSeconds = 10_800

    const updateResponse = await harness.app.inject({
      method: 'PUT',
      url: `/strategies/${created.id}`,
      payload: {
        walletAddress: TEST_WALLET_ADDRESS,
        definition: updatedDefinition,
      },
    })
    const updated = StrategyDetailDtoSchema.parse(updateResponse.json())
    expect(updateResponse.statusCode).toBe(200)
    expect(updated.currentVersionNumber).toBe(2)
    expect(updated.versions).toHaveLength(2)
    expect(updated.definition.name).toBe(updatedDefinition.name)

    const pauseResponse = await harness.app.inject({
      method: 'POST',
      url: `/strategies/${created.id}/pause`,
    })
    expect(pauseResponse.statusCode).toBe(200)
    expect(StrategyDetailDtoSchema.parse(pauseResponse.json()).status).toBe('paused')

    const unpauseResponse = await harness.app.inject({
      method: 'POST',
      url: `/strategies/${created.id}/unpause`,
    })
    expect(unpauseResponse.statusCode).toBe(200)
    expect(StrategyDetailDtoSchema.parse(unpauseResponse.json()).status).toBe('active')
  })

  it('returns frontend-friendly validation errors for invalid strategy DSL payloads', async () => {
    const invalidPayload = createStrategyRequestBody('algo-price-hedge')
    invalidPayload.definition.branches.ifTrue.targetAssetId = invalidPayload.definition.sourceAssetId

    const response = await harness.app.inject({
      method: 'POST',
      url: '/strategies',
      payload: invalidPayload,
    })
    const body = ErrorResponseSchema.parse(response.json())

    expect(response.statusCode).toBe(400)
    expect(body.error.code).toBe('VALIDATION_ERROR')
    expect(body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: 'definition.branches.ifTrue.targetAssetId',
        }),
      ]),
    )
  })

  it('rejects strategies when the runtime protocol configuration is disabled', async () => {
    await prisma.supportedProtocolConfig.update({
      where: { protocolId: 'tinyman' },
      data: { isEnabled: false },
    })

    const response = await harness.app.inject({
      method: 'POST',
      url: '/strategies',
      payload: createStrategyRequestBody('algo-price-hedge'),
    })
    const body = ErrorResponseSchema.parse(response.json())

    expect(response.statusCode).toBe(400)
    expect(body.error.code).toBe('VALIDATION_ERROR')
    expect(body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: 'definition.branches.ifTrue.protocolId',
          code: 'runtime_config_missing',
        }),
      ]),
    )
  })

  it('returns a typed 404 when the strategy is missing', async () => {
    const response = await harness.app.inject({
      method: 'GET',
      url: '/strategies/does-not-exist',
    })

    expect(response.statusCode).toBe(404)
    expect(ErrorResponseSchema.parse(response.json()).error.code).toBe('NOT_FOUND')
  })
})
