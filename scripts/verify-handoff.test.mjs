import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const { handoffArgs, handoffReadiness, resolveHandoffOptions } = await import('./verify-handoff.mjs')

const environment = { FTB_VERIFY_HANDOFF: '/shared/verify-handoff.mjs' }

test('defaults checkpoint and checker paths under the project .git directory', () => {
  const options = resolveHandoffOptions({ argv: ['--stage', 'B'], env: environment, cwd: '/project' })
  assert.equal(options.stage, 'B')
  assert.equal(options.verifier, '/shared/verify-handoff.mjs')
  assert.equal(options.checkpoint, '/project/.git/ftb-verification-checkpoint.json')
  assert.equal(options.checker, '/project/.git/ftb-controller-required-checks.json')
})

test('accepts explicit checkpoint and checker paths', () => {
  const options = resolveHandoffOptions({ argv: ['--stage', 'A', '--checkpoint', 'checkpoint.json', '--checker', 'checker.json'], env: environment, cwd: '/project' })
  assert.equal(options.checkpoint, '/project/checkpoint.json')
  assert.equal(options.checker, '/project/checker.json')
})

test('requires a valid stage unless help is requested', () => {
  assert.throws(() => resolveHandoffOptions({ argv: [], env: environment }), /--stage A, --stage B, or --stage C/)
  assert.throws(() => resolveHandoffOptions({ argv: ['--stage', 'D'], env: environment }), /--stage A, --stage B, or --stage C/)
  assert.doesNotThrow(() => resolveHandoffOptions({ argv: ['--help'], env: environment }))
})

test('builds shared verifier arguments', () => {
  const options = resolveHandoffOptions({ argv: ['--stage', 'C'], env: environment, cwd: '/project' })
  assert.deepEqual(handoffArgs(options), ['/shared/verify-handoff.mjs', '--checkpoint', '/project/.git/ftb-verification-checkpoint.json', '--checker', '/project/.git/ftb-controller-required-checks.json', '--stage', 'C'])
})

test('reports missing verifier and checkpoint files', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-handoff-'))
  const verifier = join(directory, 'verify-handoff.mjs')
  const checkpoint = join(directory, 'checkpoint.json')
  const checker = join(directory, 'checker.json')
  writeFileSync(verifier, '')
  writeFileSync(checker, '')
  const options = { verifier, checkpoint, checker }
  assert.deepEqual(handoffReadiness(options), [`handoff checkpoint not found: ${checkpoint}`])
  writeFileSync(checkpoint, '')
  assert.deepEqual(handoffReadiness(options), [])
})
