# Release Checklist

## Required Commands

- `npm run ci:check`
- `npm run ci:integration`
- `npm run ci:frontend`
- `npm run ci:e2e`
- `npm run ci:contracts`
- `npm run smoke:api`
- `npm run smoke:localnet`
- `npm run deploy:contracts:localnet`
- `npm run deploy:contracts:testnet`

## LocalNet Gate

- Run `npm run ci:check`.
- Run `npm run ci:integration` with Postgres available.
- Run `npm run ci:frontend`.
- Run `npm run ci:e2e`.
- Run `npm run ci:contracts`.
- Run `npm run smoke:localnet`.
- Confirm API and keeper use `DEPLOYMENT_STAGE=localnet`.
- Confirm `UNATTENDED_AUTOMATION_ENABLED=false`.

## TestNet Gate

- Confirm GitHub Actions CI is green.
- Confirm the `testnet` GitHub environment has approval enabled.
- Confirm `DEPLOYER_MNEMONIC` is configured only as a GitHub environment secret.
- Run the manual `Deploy TestNet Contracts` workflow.
- Apply migrations against the TestNet/staging Postgres target before starting services.
- Keep `KEEPER_DRY_RUN=true` until protocol adapter outputs and proposal creation are reviewed.
- Keep `VAULT_AUTOMATION_MODE=dry_run` at most.

## MainNet Blockers

The project is not MainNet-ready. Do not deploy to MainNet until all blockers are closed:

- The starter contract is not a production policy controller.
- There is no wallet challenge auth.
- There is no unattended autonomous execution.
- There is no completed audit.
- There is no production controller contract with authorization, replay, cooldown, pause, and allowlist tests.
- There is no live protocol execution hardening.
- There is no external rate-limit store.
- There is no production backup automation.
- There is no monitoring/SLO backend.

## Contract Authorization Assumption Gate

- CI must run `npm run ci:contracts`.
- TEAL audit warnings from the generated starter must be reviewed before any policy-controller work.
- The starter contract is not a production policy controller and must not be treated as a funds-control layer.

## Release Validation

- Run:

  ```powershell
  npm run validate:release
  ```

- This verifies that the checklist references actual root scripts and that the MainNet blockers remain visible.
