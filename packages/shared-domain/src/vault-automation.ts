import { z } from 'zod'

import { AlgorandAddressSchema, EntityIdSchema, IsoDatetimeSchema } from './primitives.js'
import { GuardrailCheckSchema } from './execution.js'
import { GuardrailsSchema, SupportedAssetIdSchema, SupportedProtocolIdSchema } from './strategy.js'

export const VaultAutomationFeatureStatusSchema = z.enum(['disabled', 'dry_run'])

export const StrategyVaultAccountReferenceSchema = z.object({
  id: EntityIdSchema,
  strategyId: EntityIdSchema,
  vaultAddress: AlgorandAddressSchema,
  network: z.enum(['localnet', 'testnet', 'mainnet']),
  createdAt: IsoDatetimeSchema,
  enabled: z.boolean(),
})

export const VaultAutomationPolicySchema = z.object({
  mode: VaultAutomationFeatureStatusSchema,
  strategyId: EntityIdSchema,
  vaultAccountId: EntityIdSchema,
  allowedProtocolIds: z.array(SupportedProtocolIdSchema).min(1).max(8),
  allowedAssetIds: z.array(SupportedAssetIdSchema).min(1).max(8),
  guardrails: GuardrailsSchema,
  requiresHumanApproval: z.literal(true),
})

export const VaultAutomationPreflightResultSchema = z.object({
  status: z.enum(['blocked', 'dry_run_ready']),
  evaluatedAt: IsoDatetimeSchema,
  checks: z.array(GuardrailCheckSchema).min(1),
  reason: z.string().trim().min(1).max(500),
})

export type VaultAutomationFeatureStatus = z.infer<typeof VaultAutomationFeatureStatusSchema>
export type StrategyVaultAccountReference = z.infer<typeof StrategyVaultAccountReferenceSchema>
export type VaultAutomationPolicy = z.infer<typeof VaultAutomationPolicySchema>
export type VaultAutomationPreflightResult = z.infer<typeof VaultAutomationPreflightResultSchema>
