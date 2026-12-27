import test from 'node:test'
import assert from 'node:assert/strict'
import { checkEnvironment, inventoryDigest, checkInputs } from './verification-policy.mjs'
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { atomicJson, progressPath, status } from './verification-progress.mjs'

test('ordinary checks omit provider secrets; documentation invalidates only its consumers', () => {
  assert.deepEqual(checkEnvironment({}, { PATH: '/bin', FTB_RUN_ACTUAL_AI: '1', OPENAI_API_KEY: 'fixture' }), { PATH: '/bin' })
  const digest = (id, path) => inventoryDigest({ [path]: 'changed' }, checkInputs(id))
  const empty = inventoryDigest({})
  assert.equal(digest('units', 'TICKETS.md'), empty)
  assert.notEqual(digest('trackers', 'TICKETS.md'), empty)
  for (const path of ['builder/src/App.vue', 'demo/resources/foo', 'package-lock.json', 'docs/superpowers/specs/inventory.md', 'scripts/run-unit-tests.mjs']) assert.notEqual(digest('units', path), empty)
})

test('killing the scoped runner between checks preserves the completed check on resume', { timeout: 90000 }, async t => {
  const dir = mkdtempSync(join(tmpdir(), 'ftb-progress-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const criteria = join(dir, 'checks.json')
  atomicJson(criteria, { version: 1, criteria: [{ id: 'fixture', assertions: ['lint and wiring'], checks: ['lint', 'wiring'] }] })
  const args = ['scripts/verify-scoped.mjs', '--stage', 'A', '--criteria-file', criteria]
  const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] })
  let output = ''
  child.stdout.on('data', chunk => {
    output += chunk
    if (output.includes('lint: passed')) child.kill('SIGTERM')
  })
  await once(child, 'close')
  assert.ok(existsSync(progressPath(criteria)), output)
  assert.equal(status(progressPath(criteria)).completed[0], 'lint')
  assert.equal(JSON.parse(readFileSync(join(dir, 'checks.scoped-checkpoint.json'))).completed, false)
  const resumed = spawnSync(process.execPath, [...args, '--resume'], { encoding: 'utf8', timeout: 60000 })
  assert.equal(resumed.status, 0, resumed.stderr)
  assert.match(resumed.stdout, /lint: reused/)
  const original = JSON.parse(readFileSync(criteria))
  const expanded = { version:1, criteria:[...original.criteria, {id:'types', checks:['e2e-types'], assertions:['browser types']}] }
  atomicJson(criteria, expanded)
  const additional = spawnSync(process.execPath, [...args,'--resume'], {encoding:'utf8',timeout:60000})
  assert.equal(additional.status, 0, additional.stderr)
  assert.match(additional.stdout, /lint: reused/)
  assert.match(additional.stdout, /e2e-types: passed/)
  atomicJson(criteria, original)
  const removal = spawnSync(process.execPath, args, {encoding:'utf8',timeout:60000})
  assert.equal(removal.status, 2)
  assert.match(removal.stderr, /Missing scope decision/)
})
