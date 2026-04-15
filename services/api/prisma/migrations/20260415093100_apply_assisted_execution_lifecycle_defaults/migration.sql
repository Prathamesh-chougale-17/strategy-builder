UPDATE "ExecutionProposal"
SET "status" = CASE "status"::text
  WHEN 'pending_approval' THEN 'pending'::"ExecutionProposalStatus"
  WHEN 'approved' THEN 'confirmed'::"ExecutionProposalStatus"
  WHEN 'rejected' THEN 'cancelled'::"ExecutionProposalStatus"
  WHEN 'expired' THEN 'cancelled'::"ExecutionProposalStatus"
  ELSE "status"
END
WHERE "status"::text IN ('pending_approval', 'approved', 'rejected', 'expired');

UPDATE "ExecutionAttempt"
SET "status" = CASE "status"::text
  WHEN 'queued' THEN 'pending'::"ExecutionAttemptStatus"
  WHEN 'succeeded' THEN 'confirmed'::"ExecutionAttemptStatus"
  ELSE "status"
END
WHERE "status"::text IN ('queued', 'succeeded');

ALTER TABLE "ExecutionProposal" ALTER COLUMN "status" SET DEFAULT 'pending';
ALTER TABLE "ExecutionAttempt" ALTER COLUMN "status" SET DEFAULT 'pending';
