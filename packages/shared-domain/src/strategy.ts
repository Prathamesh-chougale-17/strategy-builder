import { z } from 'zod'

import {
  actionTypeValues,
  strategyStatusValues,
  supportedAssetCatalog,
  supportedAssetById,
  supportedAssetIds,
  supportedProtocolById,
  supportedProtocolCatalog,
  supportedProtocolIds,
  triggerMetricIdValues,
  triggerOperatorValues,
} from './catalog.js'
import {
  CanonicalDecimalStringSchema,
  EntityIdSchema,
  IsoDatetimeSchema,
  compareCanonicalDecimalStrings,
} from './primitives.js'

export const SupportedAssetIdSchema = z.enum([...supportedAssetIds] as [string, ...string[]])
export const SupportedProtocolIdSchema = z.enum([...supportedProtocolIds] as [string, ...string[]])

export const StrategyStatusSchema = z.enum(strategyStatusValues)
export const ActionTypeSchema = z.enum(actionTypeValues)
export const TriggerOperatorSchema = z.enum(triggerOperatorValues)
export const TriggerMetricIdSchema = z.enum(triggerMetricIdValues)

export const SupportedAssetSchema = z.object({
  id: SupportedAssetIdSchema,
  symbol: z.string().trim().min(1).max(20),
  displayName: z.string().trim().min(1).max(80),
  chain: z.literal('algorand'),
  kind: z.enum(['native', 'asa']),
  decimals: z.number().int().nonnegative(),
  isStablecoin: z.boolean(),
  isMvpEnabled: z.boolean(),
})

export const SupportedProtocolSchema = z.object({
  id: SupportedProtocolIdSchema,
  displayName: z.string().trim().min(1).max(80),
  category: z.enum(['swap', 'lending']),
  supportedActionTypes: z.array(ActionTypeSchema).min(1),
  isMvpEnabled: z.boolean(),
})

export const TriggerSchema = z.object({
  kind: z.literal('metric_threshold'),
  metricId: TriggerMetricIdSchema,
  operator: TriggerOperatorSchema,
  threshold: CanonicalDecimalStringSchema,
})

const BaseActionSchema = z.object({
  protocolId: SupportedProtocolIdSchema,
  targetAssetId: SupportedAssetIdSchema,
})

export const SwapActionSchema = BaseActionSchema.extend({
  type: z.literal('swap'),
})

export const LendActionSchema = BaseActionSchema.extend({
  type: z.literal('lend'),
})

export const WithdrawActionSchema = BaseActionSchema.extend({
  type: z.literal('withdraw'),
})

export const ActionSchema = z.discriminatedUnion('type', [SwapActionSchema, LendActionSchema, WithdrawActionSchema])

export const GuardrailsSchema = z
  .object({
    maxSlippageBps: z.number().int().min(1).max(10_000),
    cooldownSeconds: z.number().int().min(0).max(31_536_000),
    minBalance: CanonicalDecimalStringSchema,
    maxPositionSize: CanonicalDecimalStringSchema,
  })
  .superRefine((guardrails, ctx) => {
    if (compareCanonicalDecimalStrings(guardrails.maxPositionSize, guardrails.minBalance) < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxPositionSize'],
        message: 'maxPositionSize must be greater than or equal to minBalance',
      })
    }
  })

export const StrategyBranchesSchema = z.object({
  ifTrue: ActionSchema,
  ifFalse: ActionSchema,
})

export const StrategyDefinitionBaseSchema = z.object({
  version: z.literal('1.0.0'),
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().max(280).optional(),
  sourceAssetId: SupportedAssetIdSchema,
  trigger: TriggerSchema,
  branches: StrategyBranchesSchema,
  guardrails: GuardrailsSchema,
})

export const StrategyDefinitionSchema = StrategyDefinitionBaseSchema
  .superRefine((definition, ctx) => {
    const actions = [
      ['branches', 'ifTrue', definition.branches.ifTrue] as const,
      ['branches', 'ifFalse', definition.branches.ifFalse] as const,
    ]

    for (const [branchRoot, branchName, action] of actions) {
      const protocol = supportedProtocolById[action.protocolId as keyof typeof supportedProtocolById]

      if (!(protocol.supportedActionTypes as readonly string[]).includes(action.type)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [branchRoot, branchName, 'protocolId'],
          message: `${action.protocolId} does not support ${action.type} actions in the MVP`,
        })
      }

      if (action.type === 'swap' && action.targetAssetId === definition.sourceAssetId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [branchRoot, branchName, 'targetAssetId'],
          message: 'swap targetAssetId must differ from sourceAssetId',
        })
      }

      if (action.type !== 'swap' && action.targetAssetId !== definition.sourceAssetId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [branchRoot, branchName, 'targetAssetId'],
          message: `${action.type} actions must keep the targetAssetId equal to sourceAssetId in the MVP`,
        })
      }

      const targetAsset = supportedAssetById[action.targetAssetId as keyof typeof supportedAssetById]
      if (!targetAsset.isMvpEnabled) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [branchRoot, branchName, 'targetAssetId'],
          message: `${action.targetAssetId} is not enabled in the MVP catalog`,
        })
      }
    }

    const { ifTrue, ifFalse } = definition.branches
    if (
      ifTrue.type === ifFalse.type &&
      ifTrue.protocolId === ifFalse.protocolId &&
      ifTrue.targetAssetId === ifFalse.targetAssetId
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['branches'],
        message: 'ifTrue and ifFalse branches must differ in the MVP',
      })
    }
  })

export const StrategySchema = z.object({
  id: EntityIdSchema,
  ownerId: EntityIdSchema,
  status: StrategyStatusSchema,
  definition: StrategyDefinitionSchema,
  strategyHash: z.string().trim().min(1).max(128),
  createdAt: IsoDatetimeSchema,
  updatedAt: IsoDatetimeSchema,
})

export type SupportedAsset = z.infer<typeof SupportedAssetSchema>
export type SupportedProtocol = z.infer<typeof SupportedProtocolSchema>
export type Trigger = z.infer<typeof TriggerSchema>
export type Action = z.infer<typeof ActionSchema>
export type Guardrails = z.infer<typeof GuardrailsSchema>
export type StrategyDefinition = z.infer<typeof StrategyDefinitionSchema>
export type Strategy = z.infer<typeof StrategySchema>

export const supportedAssets = supportedAssetCatalog.map((asset) => SupportedAssetSchema.parse(asset))
export const supportedProtocols = supportedProtocolCatalog.map((protocol) => SupportedProtocolSchema.parse(protocol))
