# PRD: DeFi Strategy Builder MVP

## Problem Statement

Self-custody DeFi users want simple rule-based portfolio moves without wiring together generic automation tools or delegating unattended control of their primary wallet. The MVP should let a user define one constrained strategy, have an off-chain keeper evaluate it, and then receive an assisted execution proposal that they explicitly approve.

## Product Goal

Ship a safe, understandable MVP that proves the end-to-end flow for constrained strategy authoring, evaluation, proposal creation, and assisted execution on Algorand.

## Primary User

- A self-custody Algorand DeFi user who wants simple portfolio rules with explicit review before execution.

## MVP Scope

- One strategy trigger per strategy
- One IF/ELSE branch per strategy
- One source asset per strategy
- Three action types only:
  - `swap`
  - `lend`
  - `withdraw`
- Assisted execution only
- Trigger polling and evaluation off-chain
- Policy enforcement and replay protection on-chain
- LocalNet-first development
- TestNet after local hardening

## Supported MVP Catalog

### Assets

- `algo`
- `usdc`

### Protocol identifiers

- `tinyman` for `swap`
- `folks-finance` for `lend` and `withdraw`

### Trigger metrics

- `price`
- `supply_apy`
- `volatility_24h`

### Guardrails

- `maxSlippageBps`
- `cooldownSeconds`
- `minBalance`
- `maxPositionSize`

## Functional Requirements

1. Users can define a strategy with one normalized DSL payload.
2. The DSL is versioned and validation errors are renderable in the frontend.
3. Strategy normalization is deterministic so identical semantics produce the same canonical payload.
4. Strategy hashing input excludes non-policy display metadata.
5. Keeper evaluation chooses exactly one branch and creates an execution proposal.
6. Execution proposals are reviewable and idempotent.
7. Unsupported actions, protocols, assets, or schema drift must fail validation before persistence.

## Invariants

- No more than one trigger
- No action graph or nested branching
- No action types beyond `swap`, `lend`, `withdraw`
- No protocol-specific execution code in the domain or DSL layer
- No autonomous vault execution
- No wallet rekeying or unattended primary-wallet control
- No hidden strategy mutation outside normalized DSL updates

## Non-Goals

- Generic workflow runtime or DAG engine
- Multi-trigger orchestration
- Cross-chain routing
- Protocol-specific execution adapters in this phase
- UI work in this phase
- Contract changes in this phase
- Yield optimization by opaque black-box automation
- Paywalls or `x402` flows

## Success Criteria for Phase 1

- Product scope is locked in docs and typed packages
- Shared domain models are importable and testable
- DSL normalization is deterministic
- Invalid scope expansions fail tests
- Example strategies exist as executable fixtures

## Architecture Summary

- `packages/shared-domain`
  - canonical domain types and Zod schemas
- `packages/strategy-dsl`
  - constrained input schema, normalization, validation issue formatting, and hash-input helpers
- `services/api`
  - later CRUD and proposal orchestration
- `services/keeper`
  - later polling and evaluation
- Algorand contract
  - later minimal policy enforcement only

## Security Notes

- Keep all scheduling and trigger evaluation off-chain
- Keep on-chain state minimal and policy-focused
- Require explicit user approval before execution
- Preserve idempotency keys and strategy-hash verification in later execution flows
