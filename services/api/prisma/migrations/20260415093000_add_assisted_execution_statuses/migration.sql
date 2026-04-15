ALTER TYPE "ExecutionProposalStatus" ADD VALUE IF NOT EXISTS 'pending';
ALTER TYPE "ExecutionProposalStatus" ADD VALUE IF NOT EXISTS 'prepared';
ALTER TYPE "ExecutionProposalStatus" ADD VALUE IF NOT EXISTS 'awaiting_user_signature';
ALTER TYPE "ExecutionProposalStatus" ADD VALUE IF NOT EXISTS 'submitted';
ALTER TYPE "ExecutionProposalStatus" ADD VALUE IF NOT EXISTS 'confirmed';
ALTER TYPE "ExecutionProposalStatus" ADD VALUE IF NOT EXISTS 'failed';

ALTER TYPE "ExecutionAttemptStatus" ADD VALUE IF NOT EXISTS 'pending';
ALTER TYPE "ExecutionAttemptStatus" ADD VALUE IF NOT EXISTS 'prepared';
ALTER TYPE "ExecutionAttemptStatus" ADD VALUE IF NOT EXISTS 'awaiting_user_signature';
ALTER TYPE "ExecutionAttemptStatus" ADD VALUE IF NOT EXISTS 'confirmed';

ALTER TABLE "ExecutionAttempt"
  ADD COLUMN IF NOT EXISTS "idempotencyKey" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "preparedAt" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "confirmationRound" INTEGER,
  ADD COLUMN IF NOT EXISTS "executionIntentJson" JSONB,
  ADD COLUMN IF NOT EXISTS "signedPayloadJson" JSONB,
  ADD COLUMN IF NOT EXISTS "auditTrailJson" JSONB;

CREATE UNIQUE INDEX IF NOT EXISTS "ExecutionAttempt_idempotencyKey_key" ON "ExecutionAttempt"("idempotencyKey");
