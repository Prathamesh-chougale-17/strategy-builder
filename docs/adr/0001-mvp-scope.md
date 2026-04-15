# ADR 0001: Freeze the MVP Scope

## Status

Accepted

## Context

The product can easily drift into a generic automation platform unless the first release is intentionally narrow. The team needs a shared contract for what the MVP is and is not.

## Decision

The MVP scope is frozen to:

- one trigger
- one IF/ELSE branch
- one source asset
- action types limited to `swap`, `lend`, and `withdraw`
- assisted execution only
- no autonomous vault execution
- no generic DAG workflow runtime
- no paywall or `x402` logic

The shared domain and DSL packages are the enforcement layer for this scope. Any later phase that widens the action set, branch model, or execution mode must change both docs and tests deliberately.

## Consequences

- Domain code stays intentionally small and reviewable.
- Validation becomes the first line of defense against scope creep.
- Later implementation phases inherit a constrained and testable contract.

## Non-Goals

- Supporting future action categories now
- Leaving room for implicit branching or hidden side effects
