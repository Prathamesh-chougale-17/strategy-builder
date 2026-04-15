import { z } from 'zod'

import { AlgorandAddressSchema, EntityIdSchema, IsoDatetimeSchema } from './primitives.js'

export const WalletOwnerSchema = z.object({
  id: EntityIdSchema,
  walletAddress: AlgorandAddressSchema,
  displayName: z.string().trim().min(1).max(120).optional(),
  createdAt: IsoDatetimeSchema,
})

export type WalletOwner = z.infer<typeof WalletOwnerSchema>
