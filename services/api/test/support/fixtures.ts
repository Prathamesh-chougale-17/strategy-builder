import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { canonicalizeStrategyDslJson, validateStrategyDsl, type StrategyDsl } from '@strategy-builder/strategy-dsl'

import { createStrategyHash } from '../../src/lib/strategy-hash.js'

const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url))

export const TEST_WALLET_ADDRESS = 'A'.repeat(58)

export type StrategyFixtureName = 'algo-price-hedge' | 'algo-volatility-shelter' | 'usdc-yield-floor'

function cloneValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function loadStrategyFixture(name: StrategyFixtureName): StrategyDsl {
  const payload = JSON.parse(
    readFileSync(resolve(repoRoot, 'examples', 'strategies', `${name}.json`), 'utf8'),
  ) as unknown
  const validation = validateStrategyDsl(payload)

  if (!validation.success) {
    throw new Error(`Strategy fixture ${name} is invalid: ${validation.errors.map((issue) => issue.message).join('; ')}`)
  }

  return validation.data
}

export function cloneStrategyDsl(definition: StrategyDsl): StrategyDsl {
  return cloneValue(definition)
}

export function createStrategyRequestBody(name: StrategyFixtureName = 'algo-price-hedge') {
  return {
    walletAddress: TEST_WALLET_ADDRESS,
    definition: cloneStrategyDsl(loadStrategyFixture(name)),
  }
}

export function buildPersistedStrategyInput(definition: StrategyDsl) {
  return {
    definition,
    canonicalJson: canonicalizeStrategyDslJson(definition),
    strategyHash: createStrategyHash(definition),
  }
}
