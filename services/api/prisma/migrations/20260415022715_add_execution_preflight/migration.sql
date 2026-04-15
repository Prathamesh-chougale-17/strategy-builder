/*
  Warnings:

  - Added the required column `preflightJson` to the `ExecutionProposal` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "ExecutionProposal" ADD COLUMN     "preflightJson" JSONB NOT NULL;
