export interface StrategyEvaluationSummary {
  evaluatedStrategies: number
  executionProposalsCreated: number
  mode: 'noop'
}

export interface StrategyEvaluator {
  evaluate(): Promise<StrategyEvaluationSummary>
}

export function createNoopStrategyEvaluator(): StrategyEvaluator {
  return {
    evaluate(): Promise<StrategyEvaluationSummary> {
      return Promise.resolve({
        evaluatedStrategies: 0,
        executionProposalsCreated: 0,
        mode: 'noop',
      })
    },
  }
}
