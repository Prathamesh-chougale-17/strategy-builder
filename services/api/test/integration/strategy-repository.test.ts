import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { createStrategyRepository } from '../../src/repositories/strategy-repository.js'
import { createWalletOwnerRepository } from '../../src/repositories/wallet-owner-repository.js'
import { buildPersistedStrategyInput, cloneStrategyDsl, loadStrategyFixture, TEST_WALLET_ADDRESS } from '../support/fixtures.js'
import { createTestPrismaClient, prepareTestDatabase, resetTestData } from '../support/database.js'

describe('strategy repository', () => {
  const definition = loadStrategyFixture('algo-price-hedge')
  let prisma = createTestPrismaClient()

  beforeAll(async () => {
    await prepareTestDatabase()
    prisma = createTestPrismaClient()
  })

  beforeEach(async () => {
    await resetTestData()
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it('creates immutable strategy versions and advances the current pointer on change', async () => {
    const walletOwnerRepository = createWalletOwnerRepository(prisma)
    const strategyRepository = createStrategyRepository(prisma)
    const owner = await walletOwnerRepository.findOrCreateByAddress(TEST_WALLET_ADDRESS)
    const createInput = buildPersistedStrategyInput(definition)
    const created = await strategyRepository.create({
      ownerId: owner.id,
      status: 'active',
      definition: createInput.definition,
      canonicalJson: createInput.canonicalJson,
      strategyHash: createInput.strategyHash,
    })
    const updatedDefinition = cloneStrategyDsl(definition)
    updatedDefinition.name = 'ALGO price hedge revised'
    updatedDefinition.guardrails.cooldownSeconds = 14_400
    const updateInput = buildPersistedStrategyInput(updatedDefinition)
    const updated = await strategyRepository.replaceDefinition(created.id, updateInput)

    expect(created.currentVersion?.versionNumber).toBe(1)
    expect(created.versions).toHaveLength(1)
    expect(updated?.currentVersion?.versionNumber).toBe(2)
    expect(updated?.versions).toHaveLength(2)

    const versions = await prisma.strategyVersion.findMany({
      where: { strategyId: created.id },
      orderBy: { versionNumber: 'asc' },
    })

    expect(versions.map((version: (typeof versions)[number]) => version.versionNumber)).toEqual([1, 2])
    expect(versions[0]?.canonicalJson).toBe(createInput.canonicalJson)
    expect(versions[1]?.canonicalJson).toBe(updateInput.canonicalJson)
  })

  it('returns the existing version when the canonical definition does not change', async () => {
    const walletOwnerRepository = createWalletOwnerRepository(prisma)
    const strategyRepository = createStrategyRepository(prisma)
    const owner = await walletOwnerRepository.findOrCreateByAddress(TEST_WALLET_ADDRESS)
    const createInput = buildPersistedStrategyInput(definition)
    const created = await strategyRepository.create({
      ownerId: owner.id,
      status: 'active',
      definition: createInput.definition,
      canonicalJson: createInput.canonicalJson,
      strategyHash: createInput.strategyHash,
    })
    const unchanged = await strategyRepository.replaceDefinition(created.id, createInput)

    expect(unchanged?.currentVersion?.versionNumber).toBe(1)
    expect(unchanged?.versions).toHaveLength(1)
    expect(await prisma.strategyVersion.count({ where: { strategyId: created.id } })).toBe(1)
  })

  it('filters strategies by status', async () => {
    const walletOwnerRepository = createWalletOwnerRepository(prisma)
    const strategyRepository = createStrategyRepository(prisma)
    const owner = await walletOwnerRepository.findOrCreateByAddress(TEST_WALLET_ADDRESS)
    const createInput = buildPersistedStrategyInput(definition)
    const active = await strategyRepository.create({
      ownerId: owner.id,
      status: 'active',
      definition: createInput.definition,
      canonicalJson: createInput.canonicalJson,
      strategyHash: createInput.strategyHash,
    })
    const paused = await strategyRepository.create({
      ownerId: owner.id,
      status: 'active',
      definition: {
        ...createInput.definition,
        name: 'ALGO price hedge paused cohort',
      },
      canonicalJson: buildPersistedStrategyInput({
        ...createInput.definition,
        name: 'ALGO price hedge paused cohort',
      }).canonicalJson,
      strategyHash: buildPersistedStrategyInput({
        ...createInput.definition,
        name: 'ALGO price hedge paused cohort',
      }).strategyHash,
    })

    await strategyRepository.updateStatus(paused.id, 'paused', new Date())

    const activeStrategies = await strategyRepository.list({ status: 'active' })
    const pausedStrategies = await strategyRepository.list({ status: 'paused' })

    expect(activeStrategies.map((strategy) => strategy.id)).toEqual([active.id])
    expect(pausedStrategies.map((strategy) => strategy.id)).toEqual([paused.id])
  })
})
