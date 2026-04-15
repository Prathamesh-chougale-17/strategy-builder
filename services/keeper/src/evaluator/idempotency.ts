import { createHash } from 'node:crypto'

import { stableStringify } from '@strategy-builder/strategy-dsl'

import type { ProposalDraft } from './types.js'

export function createExecutionProposalIdempotencyKey(proposal: ProposalDraft): string {
  return createHash('sha256')
    .update(
      stableStringify({
        branchTaken: proposal.branchTaken,
        intendedActions: proposal.intendedActions,
        quote: proposal.quoteSnapshot
          ? {
              protocolId: proposal.quoteSnapshot.protocolId,
              quotedAt: proposal.quoteSnapshot.quotedAt,
              sourceAssetId: proposal.quoteSnapshot.sourceAssetId,
              targetAssetId: proposal.quoteSnapshot.targetAssetId,
            }
          : undefined,
        strategyHash: proposal.strategyHash,
        strategyId: proposal.strategyId,
        strategyVersionId: proposal.strategyVersionId,
        triggerSnapshot: proposal.triggerSnapshot,
      }),
    )
    .digest('hex')
}
