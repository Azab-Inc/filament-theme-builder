import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { runVerification, verificationCommands } from './verification-checkpoint.mjs'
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

function npmFixture() {
  const root = mkdtempSync(join(tmpdir(), 'ftb-handoff-npm-'))
  const checkpointPath = join(root, 'checkpoint.json')
  const checkerPath = join(root, 'checker.json')
  const verifierPath = join(root, 'verifier.mjs')
  const argsPath = join(root, 'args.json')
  const commands = verificationCommands().filter(({ id }) => ['lint', 'tooling'].includes(id))
  runVerification({ patchIdentity: 'a'.repeat(64), storagePath: checkpointPath, commands, runner: () => 0 })
  writeFileSync(verifierPath, `import { writeFileSync } from 'node:fs'; writeFileSync(process.env.FTB_STUB_ARGS, JSON.stringify(process.argv.slice(2)))`)
  const requiredChecks = commands.map((entry) => ({ id: entry.id, argv: [entry.command, ...entry.args], cwd: entry.cwd, assertionRefs: ['npm invocation test'] }))
  const checker = { stage: 'A', projectRoot: process.cwd(), requiredChecks, acceptanceCriteria: ['focused'], criteria: { focused: requiredChecks.map(({ id }) => id) }, criteriaManifest: [{ id: 'focused', disposition: 'evidenced', checks: requiredChecks.map(({ id }) => id), assertionRefs: ['npm invocation test'] }] }
  writeFileSync(checkerPath, JSON.stringify(checker))
  return { root, checkpointPath, checkerPath, verifierPath, argsPath }
}

test('actual npm invocation forwards the exact shared verifier contract after preflight', () => {
  const value = npmFixture()
  try {
    const result = spawnSync('npm', ['run', '--silent', 'verify:handoff', '--', '--stage', 'A', '--checkpoint', value.checkpointPath, '--checker', value.checkerPath], { cwd: process.cwd(), env: { ...process.env, FTB_VERIFY_HANDOFF: value.verifierPath, FTB_STUB_ARGS: value.argsPath }, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(JSON.parse(readFileSync(value.argsPath, 'utf8')), ['--checkpoint', value.checkpointPath, '--checker', value.checkerPath, '--stage', 'A'])
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('actual installed shared verifier rejects legacy npm fixtures without execution records', { skip: !existsSync(join(process.env.HOME ?? '', '.config/opencode/bin/verify-handoff.mjs')) && 'shared verifier unavailable' }, () => {
  const sharedVerifier = join(process.env.HOME ?? '', '.config/opencode/bin/verify-handoff.mjs')
  const value = npmFixture()
  try {
    const checker = JSON.parse(readFileSync(value.checkerPath, 'utf8'))
    const currentState = `const fs=require('node:fs');const c=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));console.log(JSON.stringify({ok:true,complete:true,base:c.base,patchIdentity:c.patchIdentity,currentIdentity:c.patchIdentity}))`
    checker.currentStateChecker = { argv: [process.execPath, '-e', currentState, value.checkpointPath], cwd: process.cwd(), timeoutMs: 10_000 }
    writeFileSync(value.checkerPath, JSON.stringify(checker))
    const result = spawnSync('npm', ['run', '--silent', 'verify:handoff', '--', '--stage', 'A', '--checkpoint', value.checkpointPath, '--checker', value.checkerPath], { cwd: process.cwd(), env: { ...process.env, FTB_VERIFY_HANDOFF: sharedVerifier }, encoding: 'utf8' })
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /execution records are required/i)
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('actual npm invocation rejects plan drift before invoking the shared verifier with sanitized diagnostics', () => {
  const value = npmFixture()
  try {
    const checker = JSON.parse(readFileSync(value.checkerPath, 'utf8'))
    checker.requiredChecks[0].argv = ['node', 'SECRET_SENTINEL']
    writeFileSync(value.checkerPath, JSON.stringify(checker))
    const result = spawnSync('npm', ['run', '--silent', 'verify:handoff', '--', '--stage', 'A', '--checkpoint', value.checkpointPath, '--checker', value.checkerPath], { cwd: process.cwd(), env: { ...process.env, FTB_VERIFY_HANDOFF: value.verifierPath, FTB_STUB_ARGS: value.argsPath }, encoding: 'utf8' })
    assert.equal(result.status, 2)
    assert.match(result.stderr, /verify:handoff: preflight:/)
    assert.match(result.stderr, /lint/)
    assert.doesNotMatch(result.stderr, /SECRET_SENTINEL/)
    assert.throws(() => readFileSync(value.argsPath, 'utf8'))
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('actual npm invocation preserves a shared-verifier rejection exit and reports a sanitized summary', () => {
  const value = npmFixture()
  try {
    writeFileSync(value.verifierPath, 'process.exit(3)')
    const result = spawnSync('npm', ['run', '--silent', 'verify:handoff', '--', '--stage', 'A', '--checkpoint', value.checkpointPath, '--checker', value.checkerPath], { cwd: process.cwd(), env: { ...process.env, FTB_VERIFY_HANDOFF: value.verifierPath }, encoding: 'utf8' })
    assert.equal(result.status, 3)
    assert.match(result.stderr, /shared verifier rejected the handoff \(exit 3\)/)
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

function writeFixtureFile(root, relativePath, content) {
  const absolutePath = join(root, relativePath)
  mkdirSync(dirname(absolutePath), { recursive: true })
  writeFileSync(absolutePath, content)
  return { path: relativePath, sha256: createHash('sha256').update(content).digest('hex'), bytes: Buffer.byteLength(content) }
}

function npmSupplementalFixture() {
  const root = mkdtempSync(join(tmpdir(), 'ftb-handoff-supplemental-'))
  const checkpointPath = join(root, 'checkpoint.json')
  const checkerPath = join(root, 'checker.json')
  const verifierPath = join(root, 'verifier.mjs')
  const argsPath = join(root, 'args.json')
  const commands = verificationCommands().filter(({ id }) => id === 'lint')
  runVerification({ patchIdentity: 'd'.repeat(64), storagePath: checkpointPath, commands, runner: () => 0 })
  writeFileSync(verifierPath, `import { writeFileSync } from 'node:fs'; writeFileSync(process.env.FTB_STUB_ARGS, JSON.stringify(process.argv.slice(2)))`)
  const input = writeFixtureFile(root, 'e2e/ftb-055-topbar-actual-ai.spec.ts', `test('actual AI discovers, sets, reads, and resets topbar', () => {})\n`)
  const artifact = writeFixtureFile(root, 'docs/verification/ftb-055/actual-ai.log', 'discover set read reset: ok\n')
  const checker = {
    stage: 'A',
    projectRoot: root,
    requiredChecks: [{ id: 'lint', argv: ['npm', 'run', 'lint:changed'], cwd: '.', assertionRefs: ['lint'] }],
    acceptanceCriteria: ['shared-checks', 'actual-ai'],
    criteria: { 'shared-checks': ['lint'] },
    criteriaManifest: [
      { id: 'shared-checks', disposition: 'evidenced', checks: ['lint'], assertionRefs: ['lint:changed'] },
      { id: 'actual-ai', disposition: 'evidenced', checks: [], assertionRefs: ['actual AI discovers, sets, reads, and resets topbar'] },
    ],
    supplementalEvidence: [{ criterionId: 'actual-ai', disposition: 'evidenced', argv: ['npx', 'playwright', 'test', 'e2e/ftb-055-topbar-actual-ai.spec.ts', '--reporter=line'], cwd: '.', exit: 0, artifact, inputs: [input] }],
  }
  writeFileSync(checkerPath, JSON.stringify(checker))
  return { root, checkpointPath, checkerPath, verifierPath, argsPath, checker }
}

test('actual npm invocation accepts supplemental evidence and rejects omitted required criteria', () => {
  const value = npmSupplementalFixture()
  try {
    const invoke = () => spawnSync('npm', ['run', '--silent', 'verify:handoff', '--', '--stage', 'A', '--checkpoint', value.checkpointPath, '--checker', value.checkerPath], { cwd: process.cwd(), env: { ...process.env, FTB_VERIFY_HANDOFF: value.verifierPath, FTB_STUB_ARGS: value.argsPath }, encoding: 'utf8' })
    const accepted = invoke()
    assert.equal(accepted.status, 0, accepted.stderr)
    assert.deepEqual(JSON.parse(readFileSync(value.argsPath, 'utf8')), ['--checkpoint', value.checkpointPath, '--checker', value.checkerPath, '--stage', 'A'])
    rmSync(value.argsPath, { force: true })
    value.checker.criteriaManifest = value.checker.criteriaManifest.filter(({ id }) => id !== 'actual-ai')
    value.checker.supplementalEvidence = []
    writeFileSync(value.checkerPath, JSON.stringify(value.checker))
    const rejected = invoke()
    assert.equal(rejected.status, 2)
    assert.match(rejected.stderr, /criterion/)
    assert.throws(() => readFileSync(value.argsPath, 'utf8'))
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('scoped handoff requires the dedicated scoped recording manifest', () => {
  const value = npmFixture()
  const criteriaPath = join(value.root, 'criteria.json')
  writeFileSync(criteriaPath, JSON.stringify({ version: 1, criteria: [{ id: 'focused', assertions: ['lint passes'], checks: ['lint', 'tooling'] }] }))
  try {
    const result = spawnSync('npm', ['run', '--silent', 'verify:handoff', '--', '--stage', 'A', '--criteria-file', criteriaPath, '--checkpoint', value.checkpointPath, '--checker', value.checkerPath], { cwd: process.cwd(), env: { ...process.env, FTB_VERIFY_HANDOFF: value.verifierPath, FTB_STUB_ARGS: value.argsPath }, encoding: 'utf8' })
    assert.equal(result.status, 2)
    assert.match(result.stderr, /scoped-manifest|ENOENT/i)
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})
