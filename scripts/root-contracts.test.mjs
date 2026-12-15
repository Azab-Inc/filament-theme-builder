import assert from 'node:assert/strict'
import test from 'node:test'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { browserCommands, verificationCommands } from './verification-checkpoint.mjs'
import { unitTestArgs } from './run-unit-tests.mjs'

const { paidVerificationFiles, rootContractTestExclusions, rootContractTestFiles, unitTestTimeoutMs } = await import('./root-contracts.mjs')

test('root contract list and unit timeout are shared by repository tooling', () => {
  assert.ok(rootContractTestFiles.includes('builder/scripts/changed-code-standards.test.mjs'))
  assert.equal(new Set(rootContractTestFiles).size, rootContractTestFiles.length)
  assert.ok(verificationCommands().some(({ args }) => JSON.stringify(args) === JSON.stringify(['--test', ...rootContractTestFiles])))
  assert.ok(verificationCommands().some(({ args }) => args.includes('scripts/run-unit-tests.mjs')))
  assert.ok(unitTestArgs.includes(`--testTimeout=${unitTestTimeoutMs}`))
  assert.ok(unitTestArgs.includes(`--hookTimeout=${unitTestTimeoutMs}`))
  const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.match(packageJson.scripts.test, /node scripts\/root-contracts\.mjs/)
  assert.match(packageJson.scripts.test, /node scripts\/run-unit-tests\.mjs/)
  assert.match(packageJson.scripts['type-check:e2e'], /tsc .*tsconfig\.e2e\.json/)
  assert.match(packageJson.scripts['check:trackers'], /node scripts\/check-e2e-wiring\.mjs/)
  assert.match(packageJson.scripts['verify:changed'], /verification-checkpoint\.mjs --changed/)
  assert.ok(paidVerificationFiles.includes('e2e/ftb-055-actual-ai.spec.ts'))
})

test('canonical selections include relay regressions while excluding paid actual-AI journeys', () => {
  const browserFiles = browserCommands().flatMap(({ args }) => args).filter((arg) => arg.startsWith('e2e/'))
  assert.ok(browserFiles.includes('e2e/ftb-183-pair-approval-diagnostics.spec.ts'))
  assert.ok(browserFiles.includes('e2e/pairing-copy-countdown.spec.ts'))
  assert.ok(browserFiles.includes('e2e/relay-binding-status.spec.ts'))
  assert.ok(browserFiles.includes('e2e/relay-menu-persistence.spec.ts'))
  assert.ok(browserFiles.includes('e2e/actual-ai-harness-preflight.spec.ts'))
  assert.ok(!browserFiles.includes('e2e/ftb-055-actual-ai.spec.ts'))
})

test('root contract manifest covers every safe repository script test with explicit exclusions', () => {
  const root = resolve(new URL('..', import.meta.url).pathname)
  const discovered = [
    ...readdirSync(resolve(root, 'scripts')).filter((name) => name.endsWith('.test.mjs')).map((name) => `scripts/${name}`),
    ...readdirSync(resolve(root, 'scripts/fixtures')).filter((name) => name.endsWith('.test.mjs')).map((name) => `scripts/fixtures/${name}`),
    ...readdirSync(resolve(root, 'builder/scripts')).filter((name) => name.endsWith('.test.mjs')).map((name) => `builder/scripts/${name}`),
  ].sort()
  const included = new Set(rootContractTestFiles)
  const excluded = new Set(Object.keys(rootContractTestExclusions))
  assert.equal([...included].filter((file) => excluded.has(file)).length, 0)
  assert.deepEqual([...new Set([...included, ...excluded])].sort(), discovered)
  for (const [file, reason] of Object.entries(rootContractTestExclusions)) assert.match(reason, /\S+/)
  assert.ok(excluded.size > 0)
})
