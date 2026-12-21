import { spawnSync } from 'node:child_process'
import { actualAiSpecRegistry } from './actual-ai-task-guard.mjs'

export const unitTestTimeoutMs = 5_000
export const rootContractTestFiles = [
  'scripts/retro-contracts.test.mjs',
  'scripts/check-e2e-wiring.test.mjs',
  'builder/scripts/changed-code-standards.test.mjs',
  'scripts/setup.test.mjs',
  'scripts/compose-bootstrap.test.mjs',
  'scripts/demo-first-roadmap.test.mjs',
  'scripts/check-tracker-parity.test.mjs',
  'scripts/check-verification-records.test.mjs',
  'scripts/handoff-preflight.test.mjs',
  'scripts/check-mcp-tools.test.mjs',
  'scripts/verify-handoff.test.mjs',
  'scripts/changed-code-check.test.mjs',
  'scripts/verification-checkpoint.test.mjs',
  'scripts/jenkins-contract.test.mjs',
  'scripts/repair-budget.test.mjs',
  'scripts/actual-ai-task-guard.test.mjs',
  'scripts/actual-ai-launch-policy.test.mjs',
  'scripts/actual-ai-task-plugin.test.mjs',
  'scripts/compose-node-ownership.test.mjs',
  'builder/scripts/prepare-build-output.test.mjs',
  'scripts/root-contracts.test.mjs',
  'scripts/opencode-mcp-profile.test.mjs',
  'scripts/runtime-diagnostics.test.mjs',
  'scripts/coverage-check.test.mjs',
  'scripts/check-padding-catalog-parity.test.mjs',
  'scripts/run-unit-tests.test.mjs',
  'scripts/branding-preview-payload.test.mjs',
]
export const paidVerificationFiles = Object.keys(actualAiSpecRegistry)
export const rootContractTestExclusions = { 'scripts/verification-recovery.test.mjs': 'npm run verify:recovery requires the installed host recorder and runs a separate interruptible Git fixture', 'scripts/fixtures/root-contract-excluded.test.mjs': 'fixture is used only to verify explicit manifest exclusions' }

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const result = spawnSync(process.execPath, ['--test', ...rootContractTestFiles], { stdio: 'inherit' })
  process.exitCode = result.status ?? 1
}
