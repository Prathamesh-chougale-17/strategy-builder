import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query'

import { apiClient } from './client'
import { executionProposalQueryKeys, strategyQueryKeys } from './queryKeys'
import type {
  CreateStrategyRequest,
  CancelExecutionSignatureRequest,
  ExecutionProposalDetailDto,
  ExecutionProposalListQuery,
  ExecutionProposalSummaryDto,
  PreparedExecutionDto,
  PrepareExecutionProposalRequest,
  StrategyDetailDto,
  StrategySummaryDto,
  SubmitExecutionProposalRequest,
  UpdateStrategyRequest,
} from './schemas'

export function useStrategies(status?: string): UseQueryResult<StrategySummaryDto[]> {
  return useQuery({
    queryKey: strategyQueryKeys.list(status),
    queryFn: () => apiClient.listStrategies(status),
  })
}

export function useStrategy(id: string): UseQueryResult<StrategyDetailDto> {
  return useQuery({
    queryKey: strategyQueryKeys.detail(id),
    queryFn: () => apiClient.getStrategy(id),
    enabled: Boolean(id),
  })
}

export function useCreateStrategy(): UseMutationResult<StrategyDetailDto, Error, CreateStrategyRequest> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload) => apiClient.createStrategy(payload),
    onSuccess: async (strategy) => {
      await queryClient.invalidateQueries({ queryKey: strategyQueryKeys.all })
      queryClient.setQueryData(strategyQueryKeys.detail(strategy.id), strategy)
    },
  })
}

export function useUpdateStrategy(
  id: string,
): UseMutationResult<StrategyDetailDto, Error, UpdateStrategyRequest> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload) => apiClient.updateStrategy(id, payload),
    onSuccess: async (strategy) => {
      await queryClient.invalidateQueries({ queryKey: strategyQueryKeys.all })
      queryClient.setQueryData(strategyQueryKeys.detail(strategy.id), strategy)
    },
  })
}

export function usePauseStrategy(id: string): UseMutationResult<StrategyDetailDto, Error, void> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => apiClient.pauseStrategy(id),
    onSuccess: async (strategy) => {
      await queryClient.invalidateQueries({ queryKey: strategyQueryKeys.all })
      queryClient.setQueryData(strategyQueryKeys.detail(strategy.id), strategy)
    },
  })
}

export function useUnpauseStrategy(id: string): UseMutationResult<StrategyDetailDto, Error, void> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => apiClient.unpauseStrategy(id),
    onSuccess: async (strategy) => {
      await queryClient.invalidateQueries({ queryKey: strategyQueryKeys.all })
      queryClient.setQueryData(strategyQueryKeys.detail(strategy.id), strategy)
    },
  })
}

export function useExecutionProposals(
  query: ExecutionProposalListQuery = {},
): UseQueryResult<ExecutionProposalSummaryDto[]> {
  return useQuery({
    queryKey: executionProposalQueryKeys.list(query),
    queryFn: () => apiClient.listExecutionProposals(query),
  })
}

export function useExecutionProposal(id: string): UseQueryResult<ExecutionProposalDetailDto> {
  return useQuery({
    queryKey: executionProposalQueryKeys.detail(id),
    queryFn: () => apiClient.getExecutionProposal(id),
    enabled: Boolean(id),
  })
}

export function usePrepareExecutionProposal(
  id: string,
): UseMutationResult<PreparedExecutionDto, Error, PrepareExecutionProposalRequest> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload) => apiClient.prepareExecutionProposal(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: executionProposalQueryKeys.all })
    },
  })
}

export function useSubmitExecutionProposal(
  id: string,
): UseMutationResult<ExecutionProposalDetailDto, Error, SubmitExecutionProposalRequest> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload) => apiClient.submitExecutionProposal(id, payload),
    onSuccess: async (proposal) => {
      await queryClient.invalidateQueries({ queryKey: executionProposalQueryKeys.lists() })
      queryClient.setQueryData(executionProposalQueryKeys.detail(proposal.id), proposal)
    },
  })
}

export function useCancelExecutionSignature(
  id: string,
): UseMutationResult<ExecutionProposalDetailDto, Error, CancelExecutionSignatureRequest> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload) => apiClient.cancelExecutionSignature(id, payload),
    onSuccess: async (proposal) => {
      await queryClient.invalidateQueries({ queryKey: executionProposalQueryKeys.lists() })
      queryClient.setQueryData(executionProposalQueryKeys.detail(proposal.id), proposal)
    },
  })
}
