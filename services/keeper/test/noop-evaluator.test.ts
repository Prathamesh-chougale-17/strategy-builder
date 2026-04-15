import { describe, expect, it } from 'vitest'

import { createNoopStrategyEvaluator } from '../src/evaluator/noop-evaluator.js'

describe('noop strategy evaluator', () => {
  it('returns an empty evaluation summary', async () => {
    const evaluator = createNoopStrategyEvaluator()

    await expect(evaluator.evaluate()).resolves.toEqual({
      evaluatedStrategies: 0,
      executionProposalsCreated: 0,
      mode: 'noop',
    })
  })
})
