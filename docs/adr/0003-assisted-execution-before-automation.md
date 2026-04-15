# ADR 0003: Assisted Execution Before Automation

## Status

Accepted

## Context

Unattended execution introduces wallet risk, approval-surface risk, and operational risk. The MVP needs a user-review checkpoint before funds move.

## Decision

- Keeper evaluation creates execution proposals only.
- Users explicitly approve or reject proposals.
- Execution attempts are modeled and tracked, but not made autonomous.
- No rekeying or privileged wallet shortcuts are allowed in the MVP.

## Consequences

- Users retain final control over execution.
- Proposal and attempt models can be designed now without prematurely implementing automation.
- The path to future automation remains possible, but requires separate threat modeling and additional ADRs.

## Non-Goals

- Autonomous vault management
- Silent background execution
- Unattended hot-wallet strategy execution
