# Vault Automation Design

## Phase 9 Position

Vault automation is design-only scaffolding in Phase 9. The product remains assisted execution first: the keeper creates execution proposals, the user reviews them, and the user signs with their wallet.

Runtime defaults must remain:

```env
UNATTENDED_AUTOMATION_ENABLED=false
VAULT_AUTOMATION_MODE=disabled
```

## Hard Rules

- Always use dedicated strategy vault accounts for any future unattended automation.
- never automate the user primary wallet.
- Never rekey the user primary wallet.
- Never let frontend code calculate protocol execution independently of backend adapters.
- Never enable unattended execution without a dedicated threat model, tests, and operator approval.

## Intended Future Shape

- A `StrategyVaultAccountReference` records the dedicated vault address, network, owning strategy, and enabled state.
- A `VaultAutomationPolicy` records allowed protocols, allowed assets, guardrails, and `requiresHumanApproval=true`.
- A `VaultAutomationPreflightResult` records whether a future vault action would be blocked or dry-run ready.
- A future runner may evaluate policies only when `VAULT_AUTOMATION_MODE=dry_run`; it must still not submit transactions in Phase 9.

## Feature Flag Behavior

- `UNATTENDED_AUTOMATION_ENABLED=true` must fail service startup.
- `VAULT_AUTOMATION_MODE=dry_run` is allowed only for design/preflight surfaces and TestNet planning.
- `VAULT_AUTOMATION_MODE=disabled` is required for MainNet.
- No code path should sign, submit, or schedule autonomous transactions.

## Minimum Work Before Enablement

- Replace the starter contract with a real controller contract.
- Add vault account provisioning with least-privilege funding controls.
- Add contract authorization checks for owner, vault reference, strategy hash, nonce, cooldown, pause, asset allowlist, and protocol allowlist.
- Add wallet challenge auth and operator authorization for API mutations.
- Add end-to-end LocalNet tests that prove no primary-wallet automation is possible.
- Complete an external review before any production enablement.
