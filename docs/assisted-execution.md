# Assisted Execution

Phase 8 completes the MVP loop without introducing autonomous vault execution. The keeper creates proposals, the API prepares adapter-backed execution intent, the frontend shows the exact guardrails and typed client call, and the connected wallet signs before the API records the result.

## Sequence

```mermaid
sequenceDiagram
  participant K as Keeper
  participant DB as Postgres
  participant API as API service
  participant UI as Frontend
  participant W as User wallet
  participant ALG as LocalNet

  K->>DB: Create pending ExecutionProposal
  UI->>API: GET /execution-proposals/:id
  API->>DB: Load proposal, preflight, attempts
  API-->>UI: Proposal detail and guardrail summary
  UI->>API: POST /execution-proposals/:id/prepare
  API->>API: Build protocol adapter intent
  API->>DB: Create awaiting_user_signature ExecutionAttempt
  API-->>UI: Protocol intent + typed client call metadata
  UI->>W: Request explicit signature
  W->>ALG: Submit signed typed-client transaction
  ALG-->>W: Tx id and confirmation
  UI->>API: POST /execution-proposals/:id/submit
  API->>DB: Record tx ids, confirmation, audit trail
  API-->>UI: confirmed proposal detail
```

## Status Model

The public execution lifecycle is constrained to:

- `pending`
- `prepared`
- `awaiting_user_signature`
- `submitted`
- `confirmed`
- `failed`
- `cancelled`

The API records `prepared` and `awaiting_user_signature` in the audit trail during preparation. It persists the proposal and attempt as `awaiting_user_signature` so the next required actor is unambiguous: the user wallet.

## Safety Invariants

- The keeper never signs transactions and never submits transaction groups.
- The frontend does not calculate protocol quotes or protocol preconditions; it displays backend and adapter output.
- The backend validates wallet ownership before preparing an intent.
- Submission is idempotent against the prepared attempt idempotency key.
- Stale proposals, terminal proposals, and mismatched attempts are rejected.
- User cancellation is recorded explicitly with no transaction ids.

## Local Commands

From the workspace root:

```powershell
npm run db:up
npm run db:api:migrate
npm run db:api:seed
npm run dev:api
npm run dev:keeper
```

In another terminal, run the generated frontend:

```powershell
cd projects/typescript-hello-world-frontend
npm run dev
```

For a real LocalNet wallet signing path, deploy the generated contract and provide the app id to both services:

```powershell
algokit localnet start
algokit project deploy localnet
$env:ALGO_CONTROLLER_APP_ID="<deployed-hello-world-app-id>"
```

The current typed-client signing path uses the official generated `HelloWorldClient` as the MVP controller-call placeholder. A dedicated controller contract remains a later hardening phase.
