# Keeper Architecture

## Purpose

The keeper is an off-chain worker that polls strategy inputs, evaluates the constrained MVP DSL, and creates execution proposals for assisted approval. It never signs transactions, touches wallets, or submits protocol transaction groups.

## Responsibilities

- Load active strategies and their current immutable versions from Postgres.
- Read market and protocol inputs from a pluggable input provider.
- Evaluate the single-trigger, single-branch DSL deterministically in a pure evaluator.
- Enforce guardrails and cooldowns before any proposal is persisted.
- Create execution proposals idempotently, or log the reason a strategy was skipped.
- Support dry-run mode for safe local development.

## Flow

1. `services/keeper/src/index.ts` loads validated env config and starts the polling worker.
2. `services/keeper/src/jobs/polling-worker.ts` runs the evaluation job in a loop without `setInterval`.
3. `services/keeper/src/jobs/strategy-evaluation-job.ts` checks DB readiness, loads active strategies, loads inputs, and evaluates each strategy independently.
4. `services/keeper/src/evaluator/strategy-evaluator.ts` performs pure trigger selection and preflight guardrail checks.
5. `services/keeper/src/evaluator/idempotency.ts` hashes the stable proposal inputs to prevent duplicates.
6. `services/keeper/src/repositories/execution-proposal-repository.ts` persists pending proposals and treats duplicate idempotency keys as non-fatal duplicates.

## Current input mode

For Phase 5 the keeper reads fixture data from `services/keeper/examples/local-inputs.json`. This keeps evaluation deterministic and testable while protocol adapters are still intentionally out of scope.

## Proposal invariants

Each created proposal records:

- strategy id and strategy version id
- branch taken (`ifTrue` or `ifFalse`)
- triggering metric snapshot, including observation time
- intended action list
- proposal timestamp and expiry
- guardrail configuration
- preflight results for cooldown, balance, position size, protocol state, and quote freshness
- idempotency key

## Dry-run mode

`KEEPER_DRY_RUN=true` evaluates strategies and emits structured decision logs without writing execution proposals to the database.

## Running locally

Start Postgres and apply runtime config:

```powershell
npm run db:up
npm run db:api:migrate
npm run db:api:seed
```

Create at least one active strategy through the API in another terminal:

```powershell
npm run dev:api
```

Then use a request like:

```powershell
curl -X POST http://127.0.0.1:3100/strategies `
  -H "content-type: application/json" `
  -d '{
    "walletAddress": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    "definition": {
      "version": "1.0.0",
      "name": "ALGO price hedge",
      "description": "Swap to USDC when ALGO price breaks below the configured floor, otherwise lend idle ALGO.",
      "sourceAssetId": "algo",
      "trigger": {
        "kind": "metric_threshold",
        "metricId": "price",
        "operator": "lt",
        "threshold": "0.18"
      },
      "branches": {
        "ifTrue": {
          "type": "swap",
          "protocolId": "tinyman",
          "targetAssetId": "usdc"
        },
        "ifFalse": {
          "type": "lend",
          "protocolId": "folks-finance",
          "targetAssetId": "algo"
        }
      },
      "guardrails": {
        "maxSlippageBps": 100,
        "cooldownSeconds": 3600,
        "minBalance": "10",
        "maxPositionSize": "1000"
      }
    }
  }'
```

Run the keeper in dry-run mode:

```powershell
npm run dev:keeper
```

Run the keeper with proposal persistence enabled:

```powershell
$env:KEEPER_DRY_RUN = "false"
npm run dev:keeper
```

Run the keeper tests:

```powershell
npm test -w @strategy-builder/keeper
```
