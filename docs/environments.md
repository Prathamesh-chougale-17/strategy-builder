# Environments

## LocalNet

- Use `config/env/localnet.env.example`.
- Postgres runs from `docker-compose.dev.yml`.
- AlgoKit commands:

  ```powershell
  algokit localnet start
  algokit project bootstrap all
  npm run deploy:contracts:localnet
  ```

- Keeper defaults to mock adapters and `KEEPER_DRY_RUN=true`.
- Vault automation must stay disabled.

## TestNet

- Use `config/env/testnet.env.example`.
- Contract deployment is manual through GitHub Actions `Deploy TestNet Contracts`.
- The workflow requires GitHub environment approval and `DEPLOYER_MNEMONIC`.
- Keeper can run in dry-run planning mode only until protocol adapter transport and proposal review are approved.
- Main service secrets must come from the deployment platform, not committed files.

## MainNet

- Use `config/env/mainnet.env.example` only as a checklist template.
- There is no MainNet deployment workflow in Phase 9.
- `VAULT_AUTOMATION_MODE=disabled` and `UNATTENDED_AUTOMATION_ENABLED=false` are mandatory.
- MainNet remains blocked by `docs/release-checklist.md`.
