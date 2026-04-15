import { z } from 'zod'

import {
  ApiErrorSchema,
  CancelExecutionSignatureRequestSchema,
  CreateStrategyRequestSchema,
  ExecutionProposalDetailDtoSchema,
  ExecutionProposalListQuerySchema,
  ExecutionProposalSummaryDtoSchema,
  PreparedExecutionDtoSchema,
  PrepareExecutionProposalRequestSchema,
  StrategyDetailDtoSchema,
  StrategySummaryDtoSchema,
  SubmitExecutionProposalRequestSchema,
  UpdateStrategyRequestSchema,
  type ApiErrorDetail,
  type ApiErrorResponse,
  type CancelExecutionSignatureRequest,
  type CreateStrategyRequest,
  type ExecutionProposalDetailDto,
  type ExecutionProposalListQuery,
  type ExecutionProposalSummaryDto,
  type PreparedExecutionDto,
  type PrepareExecutionProposalRequest,
  type StrategyDetailDto,
  type StrategySummaryDto,
  type SubmitExecutionProposalRequest,
  type UpdateStrategyRequest,
} from './schemas'

export class FrontendApiError extends Error {
  public readonly statusCode: number
  public readonly code: string
  public readonly details: ApiErrorDetail[]

  public constructor(response: ApiErrorResponse) {
    super(response.message)
    this.name = 'FrontendApiError'
    this.statusCode = response.statusCode
    this.code = response.code
    this.details = response.details ?? []
  }
}

function buildUrl(path: string, query?: Record<string, string | undefined>): string {
  const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api'
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = new URL(`${normalizedBase}${normalizedPath}`, window.location.origin)

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value) {
      url.searchParams.set(key, value)
    }
  }

  return normalizedBase.startsWith('http://') || normalizedBase.startsWith('https://')
    ? url.toString()
    : `${url.pathname}${url.search}${url.hash}`
}

async function parseErrorResponse(response: Response): Promise<ApiErrorResponse> {
  const fallback = {
    statusCode: response.status,
    code: 'HTTP_ERROR',
    message: response.statusText || 'Request failed',
    details: [],
  }

  try {
    const body = await response.json()
    return ApiErrorSchema.parse(body)
  } catch {
    return fallback
  }
}

async function request<TOutput>(
  path: string,
  schema: z.ZodType<TOutput>,
  init?: RequestInit,
  query?: Record<string, string | undefined>,
): Promise<TOutput> {
  const response = await fetch(buildUrl(path, query), {
    headers: {
      'content-type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  })

  if (!response.ok) {
    throw new FrontendApiError(await parseErrorResponse(response))
  }

  if (response.status === 204) {
    return schema.parse(undefined)
  }

  return schema.parse(await response.json())
}

export const apiClient = {
  listStrategies(status?: string): Promise<StrategySummaryDto[]> {
    return request('/strategies', z.array(StrategySummaryDtoSchema), undefined, { status })
  },
  getStrategy(id: string): Promise<StrategyDetailDto> {
    return request(`/strategies/${id}`, StrategyDetailDtoSchema)
  },
  createStrategy(payload: CreateStrategyRequest): Promise<StrategyDetailDto> {
    return request('/strategies', StrategyDetailDtoSchema, {
      method: 'POST',
      body: JSON.stringify(CreateStrategyRequestSchema.parse(payload)),
    })
  },
  updateStrategy(id: string, payload: UpdateStrategyRequest): Promise<StrategyDetailDto> {
    return request(`/strategies/${id}`, StrategyDetailDtoSchema, {
      method: 'PUT',
      body: JSON.stringify(UpdateStrategyRequestSchema.parse(payload)),
    })
  },
  pauseStrategy(id: string): Promise<StrategyDetailDto> {
    return request(`/strategies/${id}/pause`, StrategyDetailDtoSchema, {
      method: 'POST',
    })
  },
  unpauseStrategy(id: string): Promise<StrategyDetailDto> {
    return request(`/strategies/${id}/unpause`, StrategyDetailDtoSchema, {
      method: 'POST',
    })
  },
  listExecutionProposals(query: ExecutionProposalListQuery = {}): Promise<ExecutionProposalSummaryDto[]> {
    const parsed = ExecutionProposalListQuerySchema.parse(query)
    return request('/execution-proposals', z.array(ExecutionProposalSummaryDtoSchema), undefined, {
      status: parsed.status,
      strategyId: parsed.strategyId,
    })
  },
  getExecutionProposal(id: string): Promise<ExecutionProposalDetailDto> {
    return request(`/execution-proposals/${id}`, ExecutionProposalDetailDtoSchema)
  },
  prepareExecutionProposal(id: string, payload: PrepareExecutionProposalRequest): Promise<PreparedExecutionDto> {
    return request(`/execution-proposals/${id}/prepare`, PreparedExecutionDtoSchema, {
      method: 'POST',
      body: JSON.stringify(PrepareExecutionProposalRequestSchema.parse(payload)),
    })
  },
  submitExecutionProposal(
    id: string,
    payload: SubmitExecutionProposalRequest,
  ): Promise<ExecutionProposalDetailDto> {
    return request(`/execution-proposals/${id}/submit`, ExecutionProposalDetailDtoSchema, {
      method: 'POST',
      body: JSON.stringify(SubmitExecutionProposalRequestSchema.parse(payload)),
    })
  },
  cancelExecutionSignature(
    id: string,
    payload: CancelExecutionSignatureRequest,
  ): Promise<ExecutionProposalDetailDto> {
    return request(`/execution-proposals/${id}/cancel-signature`, ExecutionProposalDetailDtoSchema, {
      method: 'POST',
      body: JSON.stringify(CancelExecutionSignatureRequestSchema.parse(payload)),
    })
  },
}
