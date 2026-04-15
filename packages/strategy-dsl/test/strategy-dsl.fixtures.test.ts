import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { normalizeStrategyDsl } from '../src/index.js'

const fixtureDirectory = join(process.cwd(), '..', '..', 'examples', 'strategies')

describe('strategy-dsl example fixtures', () => {
  for (const fixtureName of readdirSync(fixtureDirectory).filter((entry) => entry.endsWith('.json'))) {
    it(`validates ${fixtureName}`, () => {
      const fixture = JSON.parse(readFileSync(join(fixtureDirectory, fixtureName), 'utf8')) as unknown
      const normalized = normalizeStrategyDsl(fixture)

      expect(normalized).toEqual(fixture)
    })
  }
})
