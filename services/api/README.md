# API Service

The API service owns strategy CRUD, immutable strategy version recording, and read-only execution proposal retrieval for the MVP.

## Local prerequisites

Start the shared development database from the workspace root:

```powershell
npm run db:up
```

The local Postgres container is published on `127.0.0.1:5433` to avoid conflicts with host-level Postgres services.

## Migrate and seed

From the workspace root:

```powershell
npm run db:api:migrate
npm run db:api:seed
```

Or directly in the API workspace:

```powershell
npm run prisma:migrate:deploy -w @strategy-builder/api
npm run prisma:seed -w @strategy-builder/api
```

## Run the API

```powershell
npm run dev:api
```

The default API address is `http://127.0.0.1:3100`.

## Test commands

```powershell
npm test -w @strategy-builder/api
npm run test:integration -w @strategy-builder/api
npm run test:api:integration
```

## Curl examples

Health:

```bash
curl http://127.0.0.1:3100/health
```

Create a strategy:

```bash
curl -X POST http://127.0.0.1:3100/strategies \
  -H "content-type: application/json" \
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

List strategies:

```bash
curl http://127.0.0.1:3100/strategies
```

Update a strategy definition:

```bash
curl -X PUT http://127.0.0.1:3100/strategies/<strategy-id> \
  -H "content-type: application/json" \
  -d '{
    "walletAddress": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    "definition": {
      "version": "1.0.0",
      "name": "ALGO hedge with longer cooldown",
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
        "cooldownSeconds": 10800,
        "minBalance": "10",
        "maxPositionSize": "1000"
      }
    }
  }'
```

Pause and unpause:

```bash
curl -X POST http://127.0.0.1:3100/strategies/<strategy-id>/pause
curl -X POST http://127.0.0.1:3100/strategies/<strategy-id>/unpause
```

List execution proposals:

```bash
curl "http://127.0.0.1:3100/execution-proposals?status=pending"
```

Get a single execution proposal:

```bash
curl http://127.0.0.1:3100/execution-proposals/<proposal-id>
```

Prepare an assisted execution intent:

```bash
curl -X POST http://127.0.0.1:3100/execution-proposals/<proposal-id>/prepare \
  -H "content-type: application/json" \
  -d '{
    "walletAddress": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    "idempotencyKey": "manual-prepare-key"
  }'
```

Record a signed result after the wallet submits transactions:

```bash
curl -X POST http://127.0.0.1:3100/execution-proposals/<proposal-id>/submit \
  -H "content-type: application/json" \
  -d '{
    "attemptId": "<attempt-id>",
    "idempotencyKey": "manual-prepare-key",
    "transactionIds": ["<tx-id>"],
    "confirmationRound": 1234
  }'
```

Cancel a wallet signature flow:

```bash
curl -X POST http://127.0.0.1:3100/execution-proposals/<proposal-id>/cancel-signature \
  -H "content-type: application/json" \
  -d '{
    "attemptId": "<attempt-id>",
    "reason": "User closed wallet approval modal"
  }'
```
