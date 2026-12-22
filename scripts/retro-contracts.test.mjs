import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { verificationCommands, browserCommands } from './verification-checkpoint.mjs'
import { nextActualAiAttempt, resolveActualAiPolicy } from './actual-ai-launch-policy.mjs'
import { clientMetadata } from './actual-ai-metadata.mjs'
import { timingSummary } from './unit-progress-reporter.mjs'
import { summarize } from './tracker-summary.mjs'
import { commandMetadata } from './verification-checkpoint.mjs'
import { metadataDelta, runSequence } from './scoped-recovery.mjs'

test('only tracker drift and identical runtime permit metadata refresh', () => {
  const before = { 'TICKETS.md': 'a', 'builder/src/App.vue': 'v1' }
  const after = { ...before, 'TICKETS.md': 'b' }
  assert.ok(metadataDelta(before, after, 'runtime', 'runtime'))
  for (const path of ['builder/src/App.vue', 'e2e/test.ts', 'package-lock.json', 'SPECS.md', 'docs/verification/ftb-056-inventory.md']) {
    assert.ok(!metadataDelta(before, { ...after, [path]: 'changed' }, 'runtime', 'runtime'))
  }
  assert.ok(!metadataDelta(before, after, 'runtime', 'other'))
  assert.ok(!metadataDelta(before, after, null, null))
})

test('independent checks continue serially only on request; all failures survive', () => {
  for (const keepGoing of [false, true]) {
    const seen = []
    const failed = runSequence(['a','b','c'], keepGoing, id => { seen.push(id); return id === 'b' })
    assert.deepEqual(seen, keepGoing ? ['a','b','c'] : ['a'])
    assert.deepEqual(failed, keepGoing ? ['a','c'] : ['a'])
  }
})

test('chart changes select native chart regression coverage', () => {
  for (const path of ['builder/src/components/ChartAppearanceField.vue','builder/src/registry/filament-chart-controls.json','demo/app/Mcp/Tools/LocalThemeTokenOperation.php','demo/resources/views/filament/preview-bridge.blade.php']) {
    assert.ok(verificationCommands({ changed: true, changedPaths: [path], changedSpecs: [] }).some(c => c.id === 'browser-chart-appearance'), path)
  }
})
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('tracker summaries preserve manual content and skip a dependency until its ticket is done', () => {
  const tickets = '<a id="ftb-071"></a>\n**Status:** Testing\n**Blocked by:** None\n**Index summary:** Working\n<a id="ftb-072"></a>\n**Status:** ready-for-agent\n**Blocked by:** [FTB-071](#ftb-071)'
  const order = '<!-- generated:next -->\n<!-- /generated:next -->\n## 1. Work\n1. [FTB-072](./TICKETS.md#ftb-072)\n2. [FTB-071](./TICKETS.md#ftb-071)'
  const issues = '| [FTB-071](ticket) | [#73](issue) | old | <!-- summary:FTB-071 --> | Manual |'
  const initial = summarize(tickets, issues, order)
  assert.match(initial.order, /candidate:\*\* \[FTB-071\]/)
  assert.match(initial.issues, /Working .*Manual/)
  assert.deepEqual(summarize(tickets, initial.issues, initial.order), initial)
  assert.match(summarize(tickets.replace('Testing', 'Done'), issues, order).order, /candidate:\*\* \[FTB-072\]/)
})

test('acceptance dependencies stay visible without blocking independent implementation', () => {
  const tickets = '<a id="ftb-072"></a>\n**Status:** Testing\n**Blocked by:** None\n**Acceptance requires:** [FTB-025](#ftb-025)\n<a id="ftb-025"></a>\n**Status:** Todo\n**Blocked by:** None'
  const order = '<!-- generated:next -->\n<!-- /generated:next -->\n## 1. Work\n1. [FTB-072](./TICKETS.md#ftb-072)\n2. [FTB-025](./TICKETS.md#ftb-025)'
  assert.match(summarize(tickets, '', order).order, /candidate:\*\* \[FTB-072\].*Acceptance requires.*FTB-025/s)
  assert.throws(() => summarize(tickets.replace('Todo','Todo\n**Acceptance requires:** FTB-072'), '', order), /cycle/)
  assert.throws(() => summarize(tickets.replace('Testing','Done'), '', order), /unmet/)
})

test('canonical fingerprints distinguish consumed inventory from unrelated ticket edits', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'ftb-inputs-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  assert.equal(spawnSync('git', ['init', '-q'], { cwd }).status, 0)
  const base = spawnSync('git', ['mktree'], { cwd, input: '', encoding: 'utf8' }).stdout.trim()
  const fingerprint = id => commandMetadata(verificationCommands().find(c => c.id === id), 'fixture', { cwd, base }).fingerprint
  const before = fingerprint('units')
  const trackers = fingerprint('trackers')
  writeFileSync(join(cwd, 'TICKETS.md'), 'new')
  assert.equal(fingerprint('units'), before)
  assert.notEqual(fingerprint('trackers'), trackers)
  writeFileSync(join(cwd, 'COVERAGE.md'), 'new')
  assert.notEqual(fingerprint('units'), before)
})

test('observed metadata is bounded, deduplicated and independent of requested model', () => {
  const capture = clientMetadata()
  assert.equal(capture.summary().complete, false)
  const info = { id: 'm1', sessionID: 'ses_test', role: 'assistant', providerID: 'fixture', modelID: 'small', cost: 0.1, tokens: { input: 5, output: 3 }, prompt: 'private' }
  capture.message(info)
  capture.message({ ...info, cost: 0.2 })
  capture.tool('mock_read')
  assert.deepEqual(capture.summary(), { sessionIds: ['ses_test'], models: ['fixture/small'], assistantMessages: 1, inputTokens: 5, outputTokens: 3, reportedCostUsd: 0.2, toolNames: ['mock_read'], toolCalls: 1, complete: true, dropped: 0 })
  capture.message({ ...info, id: 'invalid id' })
  assert.equal(capture.summary().complete, false)
  assert.equal(capture.summary().dropped, 1)
  assert.equal(timingSummary([{ ms: 1 }, { ms: 30 }, { ms: 2 }]).p95Ms, 30)
})

test('ordinary subprocess deadlines terminate the actual child and strip model opt-ins', () => {
  const result = spawnSync(process.execPath, ['scripts/check-supervisor.mjs', JSON.stringify({ command: process.execPath, args: ['-e', 'if(process.env.FTB_RUN_ACTUAL_AI)process.exit(7);setTimeout(()=>{},10000)'], cwd: '.', timeout: 500, limit: 500 })], { env: { ...process.env, FTB_RUN_ACTUAL_AI: '1' }, timeout: 5000 })
  assert.equal(result.status, 124)
})

test('ordinary runs cannot reuse browser state, and shared harness edits select only harness tests', () => {
  assert.ok(verificationCommands().filter(c => c.scope === 'browser').every(c => c.resumeReusable === false))
  const changed = verificationCommands({ changed: true, changedPaths: ['e2e/support/actual-ai-client.ts'], changedSpecs: [] })
  assert.deepEqual(changed.filter(c => c.command === 'npx').map(c => c.id), ['browser-ai-harness'])
  const bridge = browserCommands().find(c => c.id === 'browser-bridge-inspector')
  assert.ok(!bridge.args.some(s => s.includes('ftb-182')))
})

test('coverage summary is bounded and target views use exact IDs', () => {
  const run = (...args) => spawnSync(process.execPath, ['scripts/coverage-check.mjs', ...args], { encoding: 'utf8' })
  assert.ok(run().stdout.length < 2000)
  assert.equal(JSON.parse(run('--json', '--target', 'dashboard.chart').stdout).entries.length, 1)
  assert.notEqual(run('--target', 'dashboard').status, 0)
})

test('a successful client is terminal even after a mutation', () => {
  const policy = resolveActualAiPolicy()
  const decision = nextActualAiAttempt({ policy, failure: 'none', sideEffect: true, exitCode: 0 })
  assert.equal(decision.reason, 'passed')
})
