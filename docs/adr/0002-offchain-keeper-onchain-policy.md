# ADR 0002: Off-Chain Keeper, On-Chain Policy

## Status

Accepted

## Context

Trigger polling, market data evaluation, and scheduling are operational concerns that change faster than on-chain policy rules. Putting them on-chain would increase complexity, gas exposure, and attack surface for the MVP.

## Decision

- Trigger polling and evaluation stay off-chain in a keeper service.
- The on-chain contract stays minimal and policy-focused.
- The strategy hash represents normalized policy input, not display metadata.
- Proposal creation happens off-chain after keeper evaluation.
- Execution authorization, pause controls, replay protection, and policy checks are enforced in the later contract/controller phase.

## Consequences

- Market data integration can evolve without redeploying strategy logic for every change.
- The contract remains auditable and easier to reason about.
- The backend must preserve deterministic normalization and idempotency to keep policy checks trustworthy.

## Non-Goals

- On-chain metric polling
- On-chain APY watchers
- Generic off-chain workflow orchestration in this phase
