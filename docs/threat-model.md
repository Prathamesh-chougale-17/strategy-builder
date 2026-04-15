# Threat Model

## Scope

This document covers the Phase 9 MVP hardening posture for the no-code DeFi Strategy Builder. The MVP remains assisted execution only: the keeper can create proposals, the API can prepare intents, and the user must explicitly review and sign with their wallet.

## Assets

- User primary wallet funds and signing authority.
- Strategy definitions, immutable strategy versions, and execution proposals.
- Protocol quotes, preflight checks, and structured execution audit trail.
- Postgres data for strategy and proposal lifecycle state.
- AlgoKit-generated contract artifacts and typed clients.

## Trust Boundaries

- Browser to API: public HTTP boundary with CORS, body limits, rate limits, Zod validation, and request IDs.
- API to Postgres: internal trusted service boundary; migrations and backups are operator-controlled.
- Keeper to API/Postgres/protocol adapters: trusted backend boundary; keeper creates proposals only.
- Frontend wallet layer to user wallet: signing remains user-approved and must not be delegated to the app.
- Smart contracts: current generated starter contract is not a production policy controller.

## Key Threats And Controls

- Abuse or scraping of public endpoints: mitigated with global and mutation-specific rate limits, payload size limits, and structured request logging.
- Malformed strategy payloads: mitigated with shared DSL validation, Zod schemas, and immutable strategy versions.
- Replay or duplicate proposals: mitigated with keeper idempotency keys and proposal status transitions.
- Stale quotes or stale metrics: mitigated with keeper freshness checks and proposal expiry.
- User wallet takeover: MVP never rekeys and never automates the user primary wallet.
- Unattended execution: blocked by `UNATTENDED_AUTOMATION_ENABLED=false`, startup validation, and feature-flag-only vault scaffolding.
- Contract policy bypass: current typed-client call is a LocalNet-assisted execution placeholder; the starter contract is not a production policy controller.

## Security Non-Goals In Phase 9

- No wallet challenge auth yet.
- No autonomous vault execution.
- No production protocol transaction groups.
- No production controller contract.
- No completed audit.
- No MainNet deploy workflow.

## Required Review Before MainNet

- Replace the starter contract with a minimal policy controller and tests for explicit authorization checks.
- Add wallet challenge authentication for mutating API routes.
- Add external rate-limit storage and production observability.
- Complete independent smart contract and execution-flow review.
- Prove backup/recovery and incident response drills.
