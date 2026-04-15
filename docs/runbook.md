# Runbook

## LocalNet Startup

1. Start Postgres:

   ```powershell
   npm run db:up
   ```

2. Apply API migrations and seed runtime config:

   ```powershell
   npm run db:api:migrate
   npm run db:api:seed
   ```

3. Start AlgoKit LocalNet and deploy contracts:

   ```powershell
   algokit localnet start
   npm run deploy:contracts:localnet
   ```

4. Run services:

   ```powershell
   npm run dev:api
   npm run dev:keeper
   npm run dev --prefix projects/typescript-hello-world-frontend
   ```

## Health And Smoke Checks

- API readiness:

  ```powershell
  npm run smoke:api
  ```

- LocalNet contract smoke:

  ```powershell
  npm run smoke:localnet
  ```

- Release gate:

  ```powershell
  npm run validate:release
  ```

## TestNet Deployment

- TestNet contract deploys are manual through the GitHub `Deploy TestNet Contracts` workflow.
- The workflow requires the GitHub `testnet` environment and `DEPLOYER_MNEMONIC` secret.
- TestNet backend services should use `config/env/testnet.env.example` as the starting point.
- Keep `UNATTENDED_AUTOMATION_ENABLED=false`.

## Observability Notes

- API and keeper logs are structured through the shared logger.
- Every API response should include `x-request-id`.
- Keeper decision logs include strategy id, version id, branch, skip reason, idempotency key, and proposal status.
- Alert manually on repeated `RATE_LIMITED`, `PAYLOAD_TOO_LARGE`, `protocol_not_ready`, `quote_stale`, or DB readiness failures until hosted monitoring exists.

## Postgres backup

- Local development data is disposable; use `docker compose -f docker-compose.dev.yml down -v` only when you intend to destroy it.
- For shared staging/TestNet, schedule `pg_dump` backups before migrations and before any contract/deployment cutover:

  ```bash
  pg_dump "$DATABASE_URL" --format=custom --file "strategy-builder-$(date +%Y%m%d%H%M%S).dump"
  ```

- Store backups outside the application host and restrict access to operators.

## Postgres recovery

- Restore to a fresh database first; do not overwrite a live database until the dump has been verified.

  ```bash
  pg_restore --clean --if-exists --dbname "$DATABASE_URL" strategy-builder-YYYYMMDDHHMMSS.dump
  ```

- After restore, run:

  ```bash
  npm run db:api:migrate
  npm run smoke:api
  ```

- Confirm strategy versions, pending proposals, and execution attempts before re-enabling the keeper.

## Incident Response

- Set `KEEPER_DRY_RUN=true` to stop proposal persistence while preserving evaluation logs.
- Pause affected strategies through the API/UI.
- Rotate any compromised deployer mnemonic and GitHub environment secrets.
- Preserve logs and DB snapshots before deleting data.
