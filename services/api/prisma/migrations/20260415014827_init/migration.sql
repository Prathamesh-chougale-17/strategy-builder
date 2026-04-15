-- CreateEnum
CREATE TYPE "StrategyStatus" AS ENUM ('draft', 'active', 'paused', 'archived');

-- CreateEnum
CREATE TYPE "ExecutionProposalStatus" AS ENUM ('pending_approval', 'approved', 'rejected', 'expired', 'cancelled');

-- CreateEnum
CREATE TYPE "ExecutionAttemptStatus" AS ENUM ('queued', 'submitted', 'succeeded', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "BranchTaken" AS ENUM ('ifTrue', 'ifFalse');

-- CreateEnum
CREATE TYPE "ProtocolCategory" AS ENUM ('swap', 'lending');

-- CreateEnum
CREATE TYPE "ActionType" AS ENUM ('swap', 'lend', 'withdraw');

-- CreateTable
CREATE TABLE "WalletOwner" (
    "id" TEXT NOT NULL,
    "walletAddress" VARCHAR(58) NOT NULL,
    "displayName" VARCHAR(120),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WalletOwner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Strategy" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "status" "StrategyStatus" NOT NULL DEFAULT 'active',
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(280),
    "sourceAssetId" VARCHAR(32) NOT NULL,
    "currentVersionId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "pausedAt" TIMESTAMPTZ(6),
    "archivedAt" TIMESTAMPTZ(6),

    CONSTRAINT "Strategy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StrategyVersion" (
    "id" TEXT NOT NULL,
    "strategyId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "dslVersion" VARCHAR(16) NOT NULL,
    "definitionJson" JSONB NOT NULL,
    "canonicalJson" TEXT NOT NULL,
    "strategyHash" VARCHAR(64) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StrategyVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExecutionProposal" (
    "id" TEXT NOT NULL,
    "strategyId" TEXT NOT NULL,
    "strategyVersionId" TEXT NOT NULL,
    "strategyHash" VARCHAR(64) NOT NULL,
    "branchTaken" "BranchTaken" NOT NULL,
    "status" "ExecutionProposalStatus" NOT NULL DEFAULT 'pending_approval',
    "proposedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "idempotencyKey" VARCHAR(120) NOT NULL,
    "triggerSnapshot" JSONB NOT NULL,
    "actionJson" JSONB NOT NULL,
    "guardrailsJson" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ExecutionProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExecutionAttempt" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "status" "ExecutionAttemptStatus" NOT NULL DEFAULT 'queued',
    "requestedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMPTZ(6),
    "completedAt" TIMESTAMPTZ(6),
    "transactionIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "errorCode" VARCHAR(80),
    "errorMessage" VARCHAR(500),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ExecutionAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuoteSnapshot" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "protocolId" VARCHAR(64) NOT NULL,
    "sourceAssetId" VARCHAR(32) NOT NULL,
    "targetAssetId" VARCHAR(32) NOT NULL,
    "quotedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "quotePayload" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuoteSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportedProtocolConfig" (
    "id" TEXT NOT NULL,
    "protocolId" VARCHAR(64) NOT NULL,
    "displayName" VARCHAR(80) NOT NULL,
    "category" "ProtocolCategory" NOT NULL,
    "supportedActionTypes" "ActionType"[],
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "SupportedProtocolConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportedAssetConfig" (
    "id" TEXT NOT NULL,
    "assetId" VARCHAR(32) NOT NULL,
    "symbol" VARCHAR(20) NOT NULL,
    "displayName" VARCHAR(80) NOT NULL,
    "chain" VARCHAR(32) NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "decimals" INTEGER NOT NULL,
    "isStablecoin" BOOLEAN NOT NULL DEFAULT false,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "SupportedAssetConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WalletOwner_walletAddress_key" ON "WalletOwner"("walletAddress");

-- CreateIndex
CREATE UNIQUE INDEX "Strategy_currentVersionId_key" ON "Strategy"("currentVersionId");

-- CreateIndex
CREATE INDEX "Strategy_ownerId_status_idx" ON "Strategy"("ownerId", "status");

-- CreateIndex
CREATE INDEX "StrategyVersion_strategyId_createdAt_idx" ON "StrategyVersion"("strategyId", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "StrategyVersion_strategyId_versionNumber_key" ON "StrategyVersion"("strategyId", "versionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ExecutionProposal_idempotencyKey_key" ON "ExecutionProposal"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ExecutionProposal_strategyId_proposedAt_idx" ON "ExecutionProposal"("strategyId", "proposedAt" DESC);

-- CreateIndex
CREATE INDEX "ExecutionProposal_status_proposedAt_idx" ON "ExecutionProposal"("status", "proposedAt" DESC);

-- CreateIndex
CREATE INDEX "ExecutionAttempt_proposalId_requestedAt_idx" ON "ExecutionAttempt"("proposalId", "requestedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "QuoteSnapshot_proposalId_key" ON "QuoteSnapshot"("proposalId");

-- CreateIndex
CREATE UNIQUE INDEX "SupportedProtocolConfig_protocolId_key" ON "SupportedProtocolConfig"("protocolId");

-- CreateIndex
CREATE UNIQUE INDEX "SupportedAssetConfig_assetId_key" ON "SupportedAssetConfig"("assetId");

-- AddForeignKey
ALTER TABLE "Strategy" ADD CONSTRAINT "Strategy_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "WalletOwner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Strategy" ADD CONSTRAINT "Strategy_currentVersionId_fkey" FOREIGN KEY ("currentVersionId") REFERENCES "StrategyVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StrategyVersion" ADD CONSTRAINT "StrategyVersion_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "Strategy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExecutionProposal" ADD CONSTRAINT "ExecutionProposal_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "Strategy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExecutionProposal" ADD CONSTRAINT "ExecutionProposal_strategyVersionId_fkey" FOREIGN KEY ("strategyVersionId") REFERENCES "StrategyVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExecutionAttempt" ADD CONSTRAINT "ExecutionAttempt_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "ExecutionProposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuoteSnapshot" ADD CONSTRAINT "QuoteSnapshot_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "ExecutionProposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
