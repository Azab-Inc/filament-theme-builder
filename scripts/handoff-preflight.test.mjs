import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { runVerification, verificationCommands, verificationPlan } from './verification-checkpoint.mjs'
import { checkCriteriaManifest, checkEvidence, checkPlanDrift, checkSupplementalEvidence, preflightHandoff } from './handoff-preflight.mjs'

const selectedIds = ['lint', 'tooling']
const patchIdentity = 'a'.repeat(64)

function fixture({ stage = 'A', requiredIds = selectedIds, mutateChecker, mutateCheckpoint } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'ftb-handoff-preflight-'))
  const checkpointPath = join(root, 'checkpoint.json')
  const checkerPath = join(root, 'checker.json')
  const commands = verificationCommands().filter(({ id }) => requiredIds.includes(id))
  runVerification({ patchIdentity, storagePath: checkpointPath, commands, runner: () => 0 })
  const requiredChecks = commands.map((entry) => ({
    id: entry.id,
    argv: [entry.command, ...entry.args],
    cwd: entry.cwd,
    assertionRefs: ['focused preflight test'],
  }))
  const checker = {
    stage,
    projectRoot: process.cwd(),
    requiredChecks,
    acceptanceCriteria: ['focused'],
    criteria: { focused: requiredIds },
    criteriaManifest: [{ id: 'focused', disposition: 'evidenced', checks: requiredIds, assertionRefs: ['focused preflight test'] }],
  }
  const checkpoint = JSON.parse(readFileSync(checkpointPath, 'utf8'))
  const nextChecker = mutateChecker ? mutateChecker(structuredClone(checker)) : checker
  const nextCheckpoint = mutateCheckpoint ? mutateCheckpoint(structuredClone(checkpoint)) : checkpoint
  writeFileSync(checkerPath, JSON.stringify(nextChecker))
  writeFileSync(checkpointPath, JSON.stringify(nextCheckpoint))
  return { root, checkpointPath, checkerPath, checker: nextChecker, checkpoint: nextCheckpoint, plan: verificationPlan() }
}

test('accepts aligned stage, plan, criteria manifest, and complete evidence', () => {
  const value = fixture()
  try {
    assert.deepEqual(checkPlanDrift({ checker: value.checker, stage: 'A', plan: value.plan, projectRoot: value.checker.projectRoot }), [])
    assert.deepEqual(checkCriteriaManifest({ checker: value.checker }), [])
    assert.deepEqual(checkEvidence({ checkpoint: value.checkpoint, checker: value.checker, storagePath: value.checkpointPath, projectRoot: value.checker.projectRoot }), [])
    const result = preflightHandoff({ checkpointPath: value.checkpointPath, checkerPath: value.checkerPath, stage: 'A' })
    assert.equal(result.ok, true)
    assert.deepEqual(result.issues, [])
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('rejects stage, unknown ID, argv, and cwd drift without echoing raw argv', () => {
  const value = fixture({ mutateChecker: (checker) => {
    checker.stage = 'C'
    checker.requiredChecks[0].argv = ['node', 'SECRET_SENTINEL']
    checker.requiredChecks[1].cwd = 'elsewhere'
    checker.requiredChecks.push({ id: 'unknown-check', argv: ['node', 'unknown'], cwd: '.', assertionRefs: ['x'] })
    return checker
  } })
  try {
    const messages = checkPlanDrift({ checker: value.checker, stage: 'A', plan: value.plan, projectRoot: value.checker.projectRoot }).map(({ message }) => message).join('\n')
    assert.match(messages, /stage/)
    assert.match(messages, /required check "lint" argv differs/)
    assert.match(messages, /"unknown-check" is not in the canonical/)
    assert.match(messages, /"tooling" cwd differs/)
    assert.doesNotMatch(messages, /SECRET_SENTINEL/)
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('rejects incomplete or ambiguous criteria manifests', () => {
  const value = fixture({ mutateChecker: (checker) => {
    checker.criteriaManifest = [
      { id: 'focused', disposition: 'evidenced', checks: ['lint'], assertionRefs: [] },
      { id: 'focused', disposition: 'not_applicable' },
    ]
    return checker
  } })
  try {
    const messages = checkCriteriaManifest({ checker: value.checker }).map(({ message }) => message).join('\n')
    assert.match(messages, /duplicated/)
    assert.match(messages, /assertion references/)
    assert.match(messages, /not_applicable rationale/)
    assert.match(messages, /required check "tooling" has no evidenced criterion/)
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('rejects missing, failed, stale, and tampered evidence', () => {
  const value = fixture({ mutateCheckpoint: (checkpoint) => {
    checkpoint.stale = true
    checkpoint.commands[0].exit = 1
    checkpoint.commands[1].inputFingerprint = undefined
    return checkpoint
  } })
  try {
    const messages = checkEvidence({ checkpoint: value.checkpoint, checker: value.checker, storagePath: value.checkpointPath, projectRoot: value.checker.projectRoot }).map(({ message }) => message).join('\n')
    assert.match(messages, /checkpoint is stale/)
    assert.match(messages, /check "lint" failed/)
    assert.match(messages, /check "tooling" input fingerprint is missing/)
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('rejects missing or tampered artifacts and malformed JSON without raw content', () => {
  const value = fixture({ mutateCheckpoint: (checkpoint) => {
    checkpoint.commands[0].outputHash = 'b'.repeat(64)
    checkpoint.commands[1].outputArtifact = 'missing.log'
    return checkpoint
  } })
  try {
    const messages = checkEvidence({ checkpoint: value.checkpoint, checker: value.checker, storagePath: value.checkpointPath, projectRoot: value.checker.projectRoot }).map(({ message }) => message).join('\n')
    assert.match(messages, /check "lint" artifact hash does not match/)
    assert.match(messages, /check "tooling" artifact is missing/)
    writeFileSync(value.checkerPath, '{"stage":"A","SECRET_SENTINEL":')
    const result = preflightHandoff({ checkpointPath: value.checkpointPath, checkerPath: value.checkerPath, stage: 'A' })
    assert.equal(result.ok, false)
    assert.match(result.issues.map(({ message }) => message).join('\n'), /checker JSON is invalid/)
    assert.doesNotMatch(result.issues.map(({ message }) => message).join('\n'), /SECRET_SENTINEL/)
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('rejects evidence whose observed argv differs from the required check', () => {
  const value = fixture({ mutateCheckpoint: (checkpoint) => {
    checkpoint.commands[0].argv = ['node', 'decoy']
    return checkpoint
  } })
  try {
    const messages = checkEvidence({ checkpoint: value.checkpoint, checker: value.checker, storagePath: value.checkpointPath, projectRoot: value.checker.projectRoot }).map(({ message }) => message).join('\n')
    assert.match(messages, /check "lint" evidence is missing/)
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

function writeEvidenceFile(root, relativePath, content) {
  const absolutePath = join(root, relativePath)
  mkdirSync(dirname(absolutePath), { recursive: true })
  writeFileSync(absolutePath, content)
  return { path: relativePath, sha256: createHash('sha256').update(content).digest('hex'), bytes: Buffer.byteLength(content) }
}

function supplementalFixture() {
  const root = mkdtempSync(join(tmpdir(), 'ftb-supplemental-'))
  const actualAiInput = writeEvidenceFile(root, 'e2e/ftb-055-topbar-actual-ai.spec.ts', "test('actual AI discovers, sets, reads, and resets topbar', () => {})\n")
  const productionInput = writeEvidenceFile(root, 'e2e/ftb-055-production.spec.ts', "test('production desktop and mobile topbar controls', () => {})\n")
  const actualAiArtifact = writeEvidenceFile(root, 'docs/verification/ftb-055/actual-ai.log', 'discover set read reset: ok\n')
  const productionArtifact = writeEvidenceFile(root, 'docs/verification/ftb-055/production.log', 'desktop mobile notification: 3 passed\n')
  const checker = {
    stage: 'C',
    projectRoot: root,
    requiredChecks: [{ id: 'lint', argv: ['npm', 'run', 'lint:changed'], cwd: '.', assertionRefs: ['lint'] }],
    acceptanceCriteria: ['shared-checks', 'actual-ai', 'production'],
    criteria: { 'shared-checks': ['lint'] },
    criteriaManifest: [
      { id: 'shared-checks', disposition: 'evidenced', checks: ['lint'], assertionRefs: ['lint:changed'] },
      { id: 'actual-ai', disposition: 'evidenced', checks: [], assertionRefs: ['actual AI discovers, sets, reads, and resets topbar'] },
      { id: 'production', disposition: 'evidenced', checks: [], assertionRefs: ['production desktop and mobile topbar controls'] },
    ],
    supplementalEvidence: [
      { criterionId: 'actual-ai', disposition: 'evidenced', argv: ['npx', 'playwright', 'test', 'e2e/ftb-055-topbar-actual-ai.spec.ts', '--reporter=line'], cwd: '.', exit: 0, artifact: actualAiArtifact, inputs: [actualAiInput] },
      { criterionId: 'production', disposition: 'evidenced', argv: ['npx', 'playwright', 'test', 'e2e/ftb-055-production.spec.ts', '--reporter=line'], cwd: '.', exit: 0, artifact: productionArtifact, inputs: [productionInput] },
    ],
  }
  return { root, checker, actualAiInput, actualAiArtifact }
}

test('accepts production/AI-shaped supplemental evidence for explicit required criteria', () => {
  const value = supplementalFixture()
  try {
    assert.deepEqual(checkCriteriaManifest({ checker: value.checker }), [])
    assert.deepEqual(checkSupplementalEvidence({ checker: value.checker, projectRoot: value.root }), [])
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('rejects omitted required criteria even when every required check is referenced', () => {
  const value = supplementalFixture()
  try {
    value.checker.criteriaManifest = value.checker.criteriaManifest.filter(({ id }) => id !== 'actual-ai')
    value.checker.supplementalEvidence = value.checker.supplementalEvidence.filter(({ criterionId }) => criterionId !== 'actual-ai')
    const codes = checkCriteriaManifest({ checker: value.checker }).map(({ code }) => code)
    assert.ok(codes.includes('criterion_missing'), codes.join(','))
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('rejects stale, failed, and tampered supplemental evidence', () => {
  const value = supplementalFixture()
  try {
    value.checker.supplementalEvidence[0].inputs[0].sha256 = 'b'.repeat(64)
    value.checker.supplementalEvidence[1].exit = 1
    value.checker.supplementalEvidence[1].artifact.sha256 = 'c'.repeat(64)
    const codes = checkSupplementalEvidence({ checker: value.checker, projectRoot: value.root }).map(({ code }) => code)
    assert.ok(codes.includes('supplemental_input_stale'), codes.join(','))
    assert.ok(codes.includes('supplemental_failed'), codes.join(','))
    assert.ok(codes.includes('supplemental_artifact_tampered'), codes.join(','))
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('keeps acceptance inventory separate from shared criteria and permits not_applicable criteria', () => {
  const value = supplementalFixture()
  try {
    value.checker.acceptanceCriteria.push('desktop-visual')
    value.checker.criteriaManifest.push({ id: 'desktop-visual', disposition: 'not_applicable', rationale: 'covered by production desktop assertions' })
    assert.deepEqual(checkCriteriaManifest({ checker: value.checker }), [])
    assert.deepEqual(checkSupplementalEvidence({ checker: value.checker, projectRoot: value.root }), [])
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('rejects empty or unknown shared criteria maps and missing acceptance inventory', () => {
  const value = supplementalFixture()
  try {
    value.checker.criteria['actual-ai'] = []
    value.checker.criteria['not-in-inventory'] = ['lint']
    const messages = checkCriteriaManifest({ checker: value.checker }).map(({ message }) => message).join('\n')
    assert.match(messages, /shared criterion "actual-ai" must reference nonempty required check IDs/)
    assert.match(messages, /shared criterion "not-in-inventory" is not in acceptanceCriteria/)
    delete value.checker.acceptanceCriteria
    const codes = checkSupplementalEvidence({ checker: value.checker, projectRoot: value.root }).map(({ code }) => code)
    assert.ok(codes.includes('acceptance_criteria_missing'), codes.join(','))
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})

test('rejects parent-directory symlink escapes for supplemental inputs and artifacts', () => {
  const value = supplementalFixture()
  const outside = mkdtempSync(join(tmpdir(), 'ftb-supplemental-outside-'))
  try {
    const secret = writeEvidenceFile(outside, 'secret.txt', 'SECRET_SENTINEL\n')
    symlinkSync(outside, join(value.root, 'escape'), 'dir')
    value.checker.supplementalEvidence[0].inputs = [{ ...secret, path: 'escape/secret.txt' }]
    value.checker.supplementalEvidence[1].artifact = { ...secret, path: 'escape/secret.txt' }
    const codes = checkSupplementalEvidence({ checker: value.checker, projectRoot: value.root }).map(({ code }) => code)
    assert.ok(codes.includes('supplemental_input_stale'), codes.join(','))
    assert.ok(codes.includes('supplemental_artifact_tampered'), codes.join(','))
  } finally {
    rmSync(value.root, { recursive: true, force: true })
    rmSync(outside, { recursive: true, force: true })
  }
})

test('accepts a symlinked project root once while rejecting nested symlinks', () => {
  const value = supplementalFixture()
  const linkedRoot = mkdtempSync(join(tmpdir(), 'ftb-supplemental-root-link-'))
  rmSync(linkedRoot, { recursive: true, force: true })
  try {
    symlinkSync(value.root, linkedRoot, 'dir')
    assert.deepEqual(checkSupplementalEvidence({ checker: value.checker, projectRoot: linkedRoot }), [])
  } finally {
    rmSync(linkedRoot, { recursive: true, force: true })
    rmSync(value.root, { recursive: true, force: true })
  }
})

test('bounds supplemental reads and rejects malformed byte metadata without throwing', () => {
  const value = supplementalFixture()
  try {
    const oversized = writeEvidenceFile(value.root, 'docs/verification/ftb-055/oversized.log', 'x'.repeat(1_048_577))
    value.checker.supplementalEvidence[0].inputs = [{ path: oversized.path, ...oversized }]
    let codes = checkSupplementalEvidence({ checker: value.checker, projectRoot: value.root }).map(({ code }) => code)
    assert.ok(codes.includes('supplemental_input_stale'), codes.join(','))
    value.checker.supplementalEvidence[0].inputs = [{ path: value.actualAiInput.path, ...value.actualAiInput, bytes: 'not-a-number' }]
    codes = checkSupplementalEvidence({ checker: value.checker, projectRoot: value.root }).map(({ code }) => code)
    assert.ok(codes.includes('supplemental_input_stale'), codes.join(','))
  } finally { rmSync(value.root, { recursive: true, force: true }) }
})
