import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = process.cwd()

function readText(path) {
  return readFileSync(resolve(root, path), 'utf8')
}

function readJson(path) {
  return JSON.parse(readText(path))
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

const packageJson = readJson('package.json')
const scripts = packageJson.scripts ?? {}
const ciWorkflow = readText('.github/workflows/ci.yml')
const deployWorkflow = readText('.github/workflows/deploy-testnet.yml')

for (const scriptName of [
  'ci:check',
  'ci:integration',
  'ci:frontend',
  'ci:e2e',
  'ci:contracts',
  'smoke:api',
  'smoke:localnet',
  'deploy:contracts:localnet',
  'deploy:contracts:testnet',
  'validate:release',
]) {
  assert(typeof scripts[scriptName] === 'string', `Missing root package script: ${scriptName}`)
}

for (const required of [
  'workspace-checks',
  'api-integration',
  'frontend-e2e',
  'localnet-contract-smoke',
  'npm run ci:check',
  'npm run ci:integration',
  'npm run ci:frontend',
  'npm run ci:e2e',
  'npm run ci:contracts',
  'npm run smoke:localnet',
]) {
  assert(ciWorkflow.includes(required), `CI workflow does not include: ${required}`)
}

assert(deployWorkflow.includes('workflow_dispatch'), 'TestNet deploy workflow must be manual')
assert(deployWorkflow.includes('environment: testnet'), 'TestNet deploy workflow must use the testnet environment')
assert(deployWorkflow.includes('DEPLOYER_MNEMONIC'), 'TestNet deploy workflow must require DEPLOYER_MNEMONIC')
assert(deployWorkflow.includes('npm run deploy:contracts:testnet'), 'TestNet deploy workflow must use the root deploy script')
assert(!deployWorkflow.includes('mainnet'), 'TestNet deploy workflow must not include MainNet deployment')

console.log('CI workflow validation passed')
