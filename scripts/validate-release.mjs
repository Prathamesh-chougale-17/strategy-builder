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
const checklist = readText('docs/release-checklist.md')
const threatModel = readText('docs/threat-model.md')
const runbook = readText('docs/runbook.md')
const vaultDesign = readText('docs/vault-automation-design.md')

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
]) {
  assert(typeof scripts[scriptName] === 'string', `Release checklist references missing script: ${scriptName}`)
  assert(checklist.includes(`npm run ${scriptName}`), `Release checklist must mention npm run ${scriptName}`)
}

for (const phrase of [
  'not MainNet-ready',
  'starter contract is not a production policy controller',
  'no wallet challenge auth',
  'no unattended autonomous execution',
  'no completed audit',
]) {
  assert(checklist.includes(phrase), `Release checklist is missing required blocker: ${phrase}`)
}

assert(threatModel.includes('starter contract is not a production policy controller'), 'Threat model must gate starter contract authorization assumptions')
assert(runbook.includes('Postgres backup'), 'Runbook must include Postgres backup guidance')
assert(runbook.includes('Postgres recovery'), 'Runbook must include Postgres recovery guidance')
assert(vaultDesign.includes('never automate the user primary wallet'), 'Vault automation design must forbid primary wallet automation')
assert(vaultDesign.includes('UNATTENDED_AUTOMATION_ENABLED=false'), 'Vault automation design must keep unattended execution disabled')

console.log('Release checklist validation passed')
