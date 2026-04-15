# Protocol Adapters

## Purpose

`packages/protocol-adapters` is the single boundary where protocol-specific integration logic lives for the MVP.

The rest of the application depends on the adapter interface, not on protocol SDKs or protocol-specific response shapes.

That keeps:

- the keeper focused on loading strategies, evaluating guardrails, and creating proposals
- the API focused on persistence and retrieval
- protocol-specific quoting, metric parsing, precondition checks, and intent construction isolated behind typed adapters

## MVP adapters

### Included

- `mock`
  - deterministic fixture-backed adapter used by local keeper runs and tests
- `tinyman`
  - swap-oriented adapter for quote, metric, precondition, and intent normalization
- `folks-finance`
  - lending-oriented adapter for quote, metric, precondition, and intent normalization

### Intentionally excluded from the MVP

- `pact`
  - not included in the runtime registry
  - deferred until Tinyman and Folks flows are hardened

## Interface contract

Every adapter implements:

- `getProtocolId()`
- `getSupportedActions()`
- `fetchMetricInputs(...)`
- `quoteAction(...)`
- `validatePreconditions(...)`
- `buildIntent(...)`
- `parsePositionState(...)`
- `describeFailure(...)`

Outputs are normalized into shared-domain types so the keeper and future UI surfaces never need to understand protocol-native payloads.

## Runtime model

The keeper now uses an adapter-backed input provider:

1. Load active strategies from Postgres.
2. Determine the protocols referenced by the current strategy branches.
3. Ask registered adapters for metric inputs.
4. Ask quote-capable adapters for normalized quotes.
5. Merge results into a shared `StrategyInputBundle`.
6. Run the pure evaluator against that bundle.
7. Persist execution proposals when preflight checks pass.

## Config centralization

Environment-specific protocol config lives in `packages/protocol-adapters/src/protocol-config.ts`.

That file centralizes:

- protocol IDs
- Algorand asset IDs used by adapters
- protocol app IDs used when building intent steps
- protocol feature toggles per network

Current mainnet values were sourced from official protocol documentation:

- Tinyman validator app ID from the official Tinyman docs
- Folks Finance pool manager, deposit, lending, and pool app IDs from the official Folks Finance contracts docs

## Mock vs real mode

### Mock mode

- default keeper mode for local development
- loads deterministic inputs from `services/keeper/examples/local-inputs.json`
- safe for repeatable evaluator and proposal tests

### Real mode

- the Tinyman and Folks adapters are real normalization layers with protocol-specific behavior
- the keeper runtime still fails closed unless live SDK transport/client wiring is supplied
- this is intentional for the MVP: no accidental live protocol traffic and no autonomous execution

## Local commands

From the workspace root:

```powershell
npm run typecheck -w @strategy-builder/protocol-adapters
npm test -w @strategy-builder/protocol-adapters
npm test -w @strategy-builder/keeper
npm run dev:keeper
```

To keep the keeper on deterministic fixture-backed inputs:

```powershell
$env:KEEPER_ADAPTER_MODE = "mock"
$env:KEEPER_PROTOCOL_NETWORK = "localnet"
npm run dev:keeper
```

## Non-goals in this phase

- no transaction signing
- no transaction submission
- no wallet session handling
- no raw SDK usage outside the adapter package
- no autonomous execution
