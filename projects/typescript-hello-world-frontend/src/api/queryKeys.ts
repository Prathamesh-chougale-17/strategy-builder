import type { ExecutionProposalListQuery } from './schemas'

function compactFilters<T extends Record<string, string | undefined>>(filters: T): T {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined)) as T
}

export const strategyQueryKeys = {
  all: ['strategies'] as const,
  lists: () => [...strategyQueryKeys.all, 'list'] as const,
  list: (status?: string) => [...strategyQueryKeys.lists(), compactFilters({ status })] as const,
  details: () => [...strategyQueryKeys.all, 'detail'] as const,
  detail: (id: string) => [...strategyQueryKeys.details(), id] as const,
}

export const executionProposalQueryKeys = {
  all: ['execution-proposals'] as const,
  lists: () => [...executionProposalQueryKeys.all, 'list'] as const,
  list: (query: ExecutionProposalListQuery = {}) =>
    [
      ...executionProposalQueryKeys.lists(),
      compactFilters({
        status: query.status,
        strategyId: query.strategyId,
      }),
    ] as const,
  details: () => [...executionProposalQueryKeys.all, 'detail'] as const,
  detail: (id: string) => [...executionProposalQueryKeys.details(), id] as const,
}
