import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { reusableRecord, recorderArguments } from './verify-scoped.mjs'
import { affectedBrowserChecks, commandMetadata } from './verification-checkpoint.mjs'
import test from 'node:test'

test('browser progress distinguishes the running step from the last successful step', async t => {
  const { default: Reporter } = await import('./browser-timing-reporter.mjs')
  const dir = mkdtempSync(join(tmpdir(), 'browser-progress-'))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  const reporter = new Reporter()
  const journey = { title:'reload', timeout:120000, location:{ file:'demo.spec.ts', line:5 } }
  reporter.onBegin({projects:[{outputDir:dir}]}, {allTests:() => [journey]})
  reporter.onTestBegin(journey)
  reporter.onStepEnd(journey, {}, {category:'test.step', title:'edit'})
  reporter.onStepBegin(journey, {}, {category:'test.step', title:'reload'})
  const progress = JSON.parse(readFileSync(join(dir,'progress.json')))
  assert.equal(progress.activeStep,'reload')
  assert.equal(progress.lastStep,'edit')
  assert.equal(progress.timeout,120000)
})

test('browser failures distinguish visual diffs from behavior failures and timeouts', async t => {
  const { default: Reporter } = await import('./browser-timing-reporter.mjs')
  const dir = mkdtempSync(join(tmpdir(), 'browser-failure-classification-'))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  const reporter = new Reporter()
  reporter.onBegin({projects:[{outputDir:dir}]}, {allTests:() => []})
  const cases = [
    ['visual', {status:'failed', duration:1200, error:{message:'Error: expect(page).toHaveScreenshot(expected) failed\nExpected an image 1280px by 900px, received 1280px by 901px.'}}, 'visual-diff'],
    ['missing-snapshot', {status:'failed', duration:900, error:{message:"A snapshot doesn't exist at e2e/example.spec.ts-snapshots/example-chromium-linux.png."}}, 'visual-diff'],
    ['behavior', {status:'failed', duration:800, error:{message:'Error: expect(locator).toBeVisible() failed'}}, 'action-or-assertion'],
    ['timeout', {status:'timedOut', duration:60000, error:{message:'Test timeout of 60000ms exceeded.'}}, 'journey-timeout'],
    ['screenshot-timeout', {status:'timedOut', duration:15000, error:{message:'Error: expect(page).toHaveScreenshot(expected) failed\nTest timeout of 15000ms exceeded.'}}, 'journey-timeout'],
  ]
  for (const [id, result, classification] of cases) {
    const entry = {id, title:id, timeout:120000, location:{file:'ftb-033.spec.ts', line:1}}
    reporter.onTestBegin(entry)
    reporter.onTestEnd(entry, result)
    assert.equal(reporter.rows.at(-1)?.failure, classification)
  }
  const progress = JSON.parse(readFileSync(join(dir,'progress.json')))
  assert.equal(progress.failure?.classification, 'journey-timeout')
})

test('CSS export UI/domain/relay changes select the registered model-free export journeys', () => {
  const check = browserCommands().find(({ id }) => id === 'browser-export-consumer')
  assert.ok(check?.args.includes('e2e/ftb-025-theme-export.spec.ts'))
  assert.ok(browserCommands().find(c => c.id === 'browser-export-mcp')?.args.includes('e2e/ftb-025-theme-export-mcp.spec.ts'))
  for (const path of ['builder/src/utils/theme-css-export.ts', 'builder/src/utils/fully-explicit-theme-export.ts', 'builder/src/utils/tailwind-css-export.ts', 'builder/src/components/ThemeExportOptionsControls.vue', 'demo/app/Mcp/Tools/LocalThemeExport.php']) {
    assert.ok(affectedBrowserChecks([path]).some(({ id }) => id === check.id), path)
  }
})

test('scoped checks run prerequisites before suites independent of criteria order', () => {
  const checks = ['browser-resource-badges', 'php', 'tooling', 'e2e-types', 'lint', 'wiring']
  const plan = deriveScopedPlan({ criteria: [{ id: 'mixed', assertions: ['coverage'], checks }] })
  assert.deepEqual(plan.commands.map(({ id }) => id), ['lint', 'wiring', 'e2e-types', 'browser-resource-badges', 'tooling', 'php'])
})

test('analytics boundaries and toolbar changes select real journeys', () => {
  for (const path of ['builder/src/composables/use-clarity-runtime.ts','builder/src/components/AnalyticsDisclosure.vue','builder/src/components/ThemeShareDialog.vue','demo/routes/api.php','demo/resources/views/filament/preview-bridge.blade.php','compose.prod.yaml']) {
    assert.ok(affectedBrowserChecks([path]).some(c => c.id === 'browser-clarity'), path)
  }
  assert.ok(browserCommands().some(c => c.args.includes('e2e/smoke.spec.ts')))
  assert.ok(affectedBrowserChecks(['builder/src/components/EditorToolbar.vue']).some(c => c.id === 'browser-editor-layout'))
})

test('e2e spec changes do not invalidate PHP or builder units but shared fixtures do', async () => {
  const { inventoryDigest, checkInputs } = await import('./verification-policy.mjs')
  for (const id of ['php','units']) {
    const digest = path => inventoryDigest({ [path]: 'changed' }, checkInputs(id))
    assert.equal(digest('e2e/example.spec.ts'), inventoryDigest({}))
    assert.notEqual(digest('builder/src/registry/filament-chart-fixtures.json'), inventoryDigest({}))
    assert.notEqual(digest('demo/resources/views/filament/preview-bridge.blade.php'), inventoryDigest({}))
  }
})

test('scope history retains failed checks through additive changes and rejects silent removal', async () => {
  const { reviseScope } = await import('./verification-scope.mjs')
  const criteria = [{ id:'privacy', checks:['php','browser-clarity'], assertions:['masked'] }]
  const first = reviseScope(null, criteria)
  first.unresolved = ['browser-clarity']
  const added = reviseScope(first, [...criteria, { id:'build', checks:['units'], assertions:['builds'] }])
  assert.deepEqual(added.original, criteria)
  assert.deepEqual(added.unresolved, ['browser-clarity'])
  assert.throws(() => reviseScope(added, criteria), /scope decision/)
  assert.throws(() => reviseScope(first, [{ ...criteria[0], checks:['php'] }]), /scope decision/)
})

test('full unit command has a batch timeout without weakening individual tests', () => {
  const [registry, command] = deriveScopedPlan({ criteria: [{ id: 'full', assertions: ['full units'], checks: ['units'] }] }).commands
  assert.equal(registry.id, 'registry')
  assert.equal(command.timeoutMs, 1_800_000)
  const before = commandMetadata({ ...command, timeoutMs: 300_000 }, 'same')
  assert.notEqual(before.fingerprint, commandMetadata(command, 'same').fingerprint)
  const args = recorderArguments(command, 'fixture-session', 'fixture-invocation')
  assert.equal(args[args.indexOf('--timeout-ms') + 1], '1800000')
  assert.equal(args[args.indexOf('--output-mode') + 1], 'full', 'private scoped log retains actual assertion diagnostics')
  assert.deepEqual(args.slice(args.indexOf('--') + 1), ['node', 'scripts/run-unit-tests.mjs'])
  assert.throws(() => recorderArguments({ ...command, timeoutMs: 0 }, 'fixture', 'fixture'), /timeout/i)
})

test('scoped reuse requires the exact successful execution record, inputs, session and log', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'scoped-reuse-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const entry = { id: 'lint', command: 'npm', args: ['run', 'lint:changed'], cwd: '.' }
  const metadata = commandMetadata(entry, 'before')
  const sessionID = `ftb-scoped-${randomUUID()}`
  const invocationID = `lint-${randomUUID()}`
  const dir = join(root, '.git', 'opencode-execution', sessionID)
  mkdirSync(dir, { recursive: true })
  const outputArtifact = `${invocationID}.json`
  const log = join(dir, `${invocationID}.log`)
  execFileSync('git', ['init', '-q'], { cwd: root })
  const record = JSON.stringify({ repo: root, cwd: root, invocationID, sessionID, checkID: entry.id, argv: metadata.argv, exit: 0, before: { files: {} } })
  const digest = (text) => createHash('sha256').update(text).digest('hex')
  const saved = { ...metadata, sessionID, completed: true, exit: 0, outputArtifact, outputBytes: Buffer.byteLength(record), outputHash: digest(record), logHash: digest('passed') }
  writeFileSync(join(dir, outputArtifact), record)
  writeFileSync(log, 'passed')
  assert.equal(reusableRecord(saved, metadata, entry, root).reused, true)
  writeFileSync(join(root, 'TICKETS.md'), 'documentation only')
  assert.equal(reusableRecord(saved, metadata, entry, root), null)
  unlinkSync(join(root, 'TICKETS.md'))
  for (const change of [{ exit: 1 }, { completed: false }, { sessionID: '../other' }, { environmentFingerprint: 'changed' }]) {
    assert.equal(reusableRecord({ ...saved, ...change }, metadata, entry, root), null)
  }
  assert.equal(reusableRecord(saved, commandMetadata(entry, 'after'), entry, root), null)
  assert.equal(reusableRecord(saved, metadata, { ...entry, resumeReusable: false }, root), null)
  writeFileSync(log, 'altered')
  assert.equal(reusableRecord(saved, metadata, entry, root), null)
  writeFileSync(log, 'passed')
  writeFileSync(join(dir, outputArtifact), '{}')
  assert.equal(reusableRecord(saved, metadata, entry, root), null)
})
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { browserCommands, checkCheckpoint, compactSummary, computePatchIdentity, createCheckpoint, defaultChangedStoragePath, defaultStoragePath, deriveScopedPlan, explainCheckpoint, isRelevantPath, isStaleCheckpoint, runVerification, scopedPaths, verificationCommands, verificationPlan } from './verification-checkpoint.mjs'

test('patch identity includes relevant tracked and untracked files but excludes docs and outputs', () => {
  const files = ['builder/src/App.vue', 'scripts/verification-checkpoint.mjs', 'docs/notes.md', 'artifacts/result.json']
  const contents = new Map(files.map((file) => [file, file]))
  const identity = computePatchIdentity(files, (file) => contents.get(file) ?? '')
  assert.equal(identity, computePatchIdentity(['builder/src/App.vue', 'scripts/verification-checkpoint.mjs'], (file) => contents.get(file) ?? ''))
  assert.equal(isRelevantPath('demo/bootstrap/app.php'), true)
  assert.equal(isRelevantPath('demo/vite.config.js'), true)
  assert.equal(isRelevantPath('builder/index.html'), true)
  assert.equal(isRelevantPath('builder/env.d.ts'), true)
  assert.equal(isRelevantPath('docs/notes.md'), false)
  assert.equal(isRelevantPath('demo/storage/framework/cache.php'), false)
  assert.equal(isRelevantPath('builder/dist/assets/app.js'), false)
  assert.equal(isRelevantPath('e2e/ftb-033-visual-regression.spec.ts-snapshots/forms-light-desktop-chromium-linux.png'), true)
  assert.equal(isRelevantPath('e2e/support/ftb-033-visual-fixture.ts'), true)
  assert.equal(isRelevantPath('e2e/support/ftb-033-screenshots.css'), true)
})

test('compact CLI summary retains status, count, skipped checks, and checkpoint artifact path', () => {
  assert.deepEqual(compactSummary({ completed: true, stale: false, commands: [{ exit: 0 }], skipped: [0] }, '.git/ftb-verification-checkpoint.json'), { status: 'passed', count: 1, skipped: 1, artifactPath: '.git/ftb-verification-checkpoint.json' })
})

test('canonical plan exposes stable IDs and a structural hash independent of invocation environment', () => {
  const plan = verificationPlan()
  assert.deepEqual(plan.checks.map(({ id }) => id), ['lint', 'tooling', 'wiring', 'registry', 'units', 'trackers', 'builder-types', 'e2e-types', 'builder-build', 'php', ...browserCommands().map(({ id }) => id)])
  assert.equal(new Set(plan.checks.map(({ id }) => id)).size, plan.checks.length)
  assert.match(plan.hash, /^[a-f0-9]{64}$/)
  const previous = process.env.FTB_PLAN_TEST
  try {
    process.env.FTB_PLAN_TEST = 'one'
    const first = verificationPlan()
    process.env.FTB_PLAN_TEST = 'two'
    assert.equal(first.hash, verificationPlan().hash)
  } finally {
    if (previous === undefined) delete process.env.FTB_PLAN_TEST
    else process.env.FTB_PLAN_TEST = previous
  }
})

test('criteria derive canonical checks, deduplicate shared selections, and reject unknown selections', () => {
  const plan = verificationPlan()
  const valid = deriveScopedPlan({ criteria: [{ id: 'focused', assertions: ['lint passes'], checks: ['lint'] }], plan })
  assert.deepEqual(valid.commands.map(({ id }) => id), ['lint'])
  assert.deepEqual(valid.commands[0].argv, ['npm', 'run', 'lint:changed'])
  assert.equal(valid.commands[0].cwd, '.')
  assert.deepEqual(deriveScopedPlan({ criteria: [{ id: 'a', assertions: ['a'], checks: ['lint'] }, { id: 'b', assertions: ['b'], checks: ['lint'] }], plan }).commands.map(({ id }) => id), ['lint'])
  assert.throws(() => deriveScopedPlan({ criteria: [{ id: 'focused', assertions: ['a'], checks: ['unknown'] }], plan }), /unknown check/i)
})

test('status is read-only and reports included/excluded paths with explicit reuse reasons', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-status-'))
  const storagePath = join(root, '.git', 'checkpoint.json')
  try {
    execFileSync('git', ['init', '-q'], { cwd: root }); execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root }); execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root })
    mkdirSync(join(root, 'builder/src'), { recursive: true }); mkdirSync(join(root, 'docs'), { recursive: true })
    writeFileSync(join(root, 'builder/src/a.ts'), 'builder'); writeFileSync(join(root, 'docs/note.md'), 'docs')
    execFileSync('git', ['add', '.'], { cwd: root }); execFileSync('git', ['commit', '-qm', 'base'], { cwd: root })
    writeFileSync(join(root, 'builder/src/a.ts'), 'builder changed'); writeFileSync(join(root, 'docs/note.md'), 'docs changed')
    const commands = [
      { id: 'builder-check', command: 'node', args: ['--version'], cwd: '.', scope: 'builder' },
      { id: 'browser', command: 'node', args: ['--version'], cwd: '.', resumeReusable: false },
    ]
    const initial = createCheckpoint({ cwd: root, storagePath })
    runVerification({ cwd: root, patchIdentity: initial.patchIdentity, base: initial.base, storagePath, commands, runner: () => 0 })
    const before = readFileSync(storagePath)
    const mtime = statSync(storagePath).mtimeMs
    const status = explainCheckpoint({ cwd: root, storagePath, commands })
    assert.equal(status.ok, true)
    assert.equal(status.checkpointPath, storagePath)
    assert.deepEqual(status.includedChangedPaths, ['builder/src/a.ts'])
    assert.deepEqual(status.excludedChangedPaths, ['docs/note.md'])
    assert.equal(status.checks[0].reason, 'reusable')
    assert.equal(status.checks[1].reason, 'browser_freshness_required')
    assert.deepEqual(readFileSync(storagePath), before)
    assert.equal(statSync(storagePath).mtimeMs, mtime)

    const checkpoint = JSON.parse(readFileSync(storagePath, 'utf8'))
    checkpoint.commands[0].exit = 1
    writeFileSync(storagePath, JSON.stringify(checkpoint))
    assert.equal(explainCheckpoint({ cwd: root, storagePath, commands }).checks[0].reason, 'previously_failed')

    checkpoint.commands[0].exit = 0
    checkpoint.commands[0].environmentFingerprint = 'changed'
    writeFileSync(storagePath, JSON.stringify(checkpoint))
    assert.equal(explainCheckpoint({ cwd: root, storagePath, commands }).checks[0].reason, 'environment_changed')

    checkpoint.commands[0].environmentFingerprint = JSON.parse(before).commands[0].environmentFingerprint
    checkpoint.commands[0].inputFingerprint = 'changed'
    writeFileSync(storagePath, JSON.stringify(checkpoint))
    assert.equal(explainCheckpoint({ cwd: root, storagePath, commands }).checks[0].reason, 'input_changed')

    checkpoint.commands[0].inputFingerprint = JSON.parse(before).commands[0].inputFingerprint
    writeFileSync(storagePath, JSON.stringify(checkpoint))
    unlinkSync(join(dirname(storagePath), checkpoint.commands[0].outputArtifact))
    assert.equal(explainCheckpoint({ cwd: root, storagePath, commands }).checks[0].reason, 'artifact_missing_or_tampered')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('checkpoint rejects stale evidence after a meaningful source edit', () => {
  assert.equal(isStaleCheckpoint('abc', 'abc'), false)
  assert.equal(isStaleCheckpoint('abc', 'def'), true)
})

test('shared runtime infrastructure invalidates both builder and demo scopes', () => {
  const base = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  for (const path of ['Dockerfile', 'Dockerfile.dev', 'Jenkinsfile', 'playwright.config.ts', 'scripts/verification-checkpoint.mjs']) {
    assert.ok(scopedPaths(process.cwd(), base, 'builder').includes(path), `${path} must invalidate builder checks`)
    assert.ok(scopedPaths(process.cwd(), base, 'demo').includes(path), `${path} must invalidate demo checks`)
  }
})

test('identity is stable across staging, commit, and documentation/output edits but records deletions', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-'))
  try {
    execFileSync('git', ['init', '-q'], { cwd: root }); execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root }); execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root })
    mkdirSync(join(root, 'builder/src'), { recursive: true }); writeFileSync(join(root, 'builder/src/a.ts'), 'const value = 1'); writeFileSync(join(root, 'package-lock.json'), '{}'); writeFileSync(join(root, 'README.md'), 'docs')
    execFileSync('git', ['add', '.'], { cwd: root }); execFileSync('git', ['commit', '-qm', 'base'], { cwd: root })
    const storagePath = join(root, '.git', 'ftb-verification-checkpoint.json')
    const first = createCheckpoint({ cwd: root, storagePath })
    mkdirSync(join(root, 'demo/app'), { recursive: true }); mkdirSync(join(root, 'demo/tests'), { recursive: true }); writeFileSync(join(root, 'demo/app/Example.php'), '<?php echo 1;'); writeFileSync(join(root, 'demo/tests/ExampleTest.php'), '<?php echo 1;'); writeFileSync(join(root, 'Dockerfile'), 'FROM node'); writeFileSync(join(root, 'phpunit.xml'), '<phpunit/>')
    writeFileSync(join(root, 'builder/src/a.ts'), 'const value = 2'); writeFileSync(join(root, 'README.md'), 'changed docs'); writeFileSync(join(root, 'artifacts-output.txt'), 'output')
    const second = createCheckpoint({ cwd: root, storagePath, base: first.base })
    execFileSync('git', ['add', 'builder/src/a.ts'], { cwd: root }); execFileSync('git', ['commit', '-qm', 'feature'], { cwd: root })
    const committed = createCheckpoint({ cwd: root, storagePath, base: first.base })
    assert.equal(second.patchIdentity, committed.patchIdentity)
    assert.equal(isRelevantPath('demo/app/Example.php'), true)
    assert.equal(isRelevantPath('demo/tests/ExampleTest.php'), true)
    assert.equal(isRelevantPath('Dockerfile'), true)
    assert.equal(isRelevantPath('phpunit.xml'), true)
    assert.equal(isRelevantPath('demo/phpunit.xml'), true)
    assert.equal(isRelevantPath('Dockerfile.dev'), true)
    assert.equal(isRelevantPath('docker/demo/start.sh'), true)
    assert.equal(isRelevantPath('demo/resources/views/example.blade.php'), true)
    assert.equal(isRelevantPath('demo/database/seeders/ExampleSeeder.php'), true)
    assert.equal(isRelevantPath('demo/routes/web.php'), true)
    assert.equal(isRelevantPath('README.md'), false)
    unlinkSync(join(root, 'builder/src/a.ts'))
    const deleted = createCheckpoint({ cwd: root, storagePath, base: first.base })
    assert.notEqual(deleted.patchIdentity, committed.patchIdentity)
    assert.match(readFileSync(storagePath, 'utf8'), /"base"/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('checkpoint state requires a complete modern successful latest record', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-state-'))
  try {
    execFileSync('git', ['init', '-q'], { cwd: root }); execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root }); execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root })
    mkdirSync(join(root, 'builder/src'), { recursive: true }); writeFileSync(join(root, 'builder/src/a.ts'), 'const value = 1'); execFileSync('git', ['add', '.'], { cwd: root }); execFileSync('git', ['commit', '-qm', 'base'], { cwd: root })
    const path = defaultStoragePath(root); assert.equal(checkCheckpoint({ cwd: root, storagePath: path }).ok, false)
    const cli = fileURLToPath(new URL('./verification-checkpoint.mjs', import.meta.url))
    assert.throws(() => execFileSync(process.execPath, [cli, 'check'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] }))
    const incomplete = createCheckpoint({ cwd: root, storagePath: path })
    assert.equal(checkCheckpoint({ cwd: root, storagePath: path }).ok, false)
    writeFileSync(path, JSON.stringify({ ...incomplete, completed: true, success: false, commands: [{ exit: 1 }], expectedCommandCount: 1 }))
    assert.equal(checkCheckpoint({ cwd: root, storagePath: path }).ok, false)
    writeFileSync(path, JSON.stringify({ ...incomplete, completed: true, success: true, endIdentity: incomplete.patchIdentity, commands: [{ exit: 0 }], expectedCommandCount: 1 }))
    assert.equal(checkCheckpoint({ cwd: root, storagePath: path }).ok, false)
    assert.throws(() => execFileSync(process.execPath, [cli, 'check'], { cwd: root, encoding: 'utf8' }))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('checkpoint storage follows the git-private path', () => {
  assert.match(defaultStoragePath(process.cwd()), /ftb-verification-checkpoint\.json$/)
})

test('runner records exact argv, safe environment, output artifact, and fingerprint after each completed check', () => {
  const calls = []
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-run-'))
  const storagePath = join(root, 'checkpoint.json')
  try {
  const result = runVerification({
    patchIdentity: 'abc',
    storagePath,
    commands: [{ command: 'node', args: ['--version'], cwd: '.', env: { COMPOSE_BASE_URL: 'http://127.0.0.1:4175', SECRET_TOKEN: 'redact-me' } }, { command: 'npm', args: ['run', 'type-check'], cwd: 'builder' }],
    runner: (command, args, options) => { calls.push({ command, args, options }); return 0 },
  })
  assert.equal(result.patchIdentity, 'abc')
  assert.deepEqual(result.commands.map(({ command, cwd, exit }) => ({ command, cwd, exit })), [
    { command: 'node --version', cwd: '.', exit: 0 },
    { command: 'npm run type-check', cwd: 'builder', exit: 0 },
  ])
  assert.equal(calls.length, 2)
  const checkpoint = JSON.parse(readFileSync(storagePath, 'utf8'))
  assert.equal(checkpoint.commands[0].argv.join(' '), 'node --version')
  assert.equal(checkpoint.commands[0].environment.COMPOSE_BASE_URL, 'http://127.0.0.1:4175')
  assert.equal(checkpoint.commands[0].environment.SECRET_TOKEN, undefined)
  assert.match(checkpoint.commands[0].outputArtifact, /output-0\.log$/)
  assert.ok(existsSync(join(root, checkpoint.commands[0].outputArtifact)))
  assert.match(checkpoint.commands[0].fingerprint, /^[a-f0-9]{64}$/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('resume skips only successful identical checks and reruns stale or interrupted records', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-resume-'))
  const storagePath = join(root, 'checkpoint.json')
  try {
    const commands = [{ command: 'node', args: ['--version'], cwd: '.' }, { command: 'node', args: ['--test'], cwd: '.' }]
    const first = runVerification({ patchIdentity: 'abc', storagePath, commands, runner: () => 0 })
    assert.deepEqual(first.commands.map(({ exit }) => exit), [0, 0])
    let calls = 0
    const resumed = runVerification({ patchIdentity: 'abc', storagePath, commands, resume: true, runner: () => { calls += 1; return 0 } })
    assert.equal(calls, 0)
    assert.deepEqual(resumed.skipped, [0, 1])
    const changed = runVerification({ patchIdentity: 'def', storagePath, commands, resume: true, runner: () => { calls += 1; return 0 } })
    assert.equal(calls, 2)
    assert.deepEqual(changed.skipped, [])
    assert.equal(changed.stale, false)
    const interrupted = runVerification({ patchIdentity: 'abc', storagePath, commands, runner: (command) => command === 'node' ? 130 : 0 })
    assert.equal(interrupted.completed, false)
    assert.equal(JSON.parse(readFileSync(storagePath, 'utf8')).completed, false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('scoped resume reuses proven-independent builder or demo checks but invalidates both on shared dependencies', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-scopes-'))
  const storagePath = join(root, 'checkpoint.json')
  try {
    execFileSync('git', ['init', '-q'], { cwd: root }); execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root }); execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root })
    mkdirSync(join(root, 'builder/src'), { recursive: true }); mkdirSync(join(root, 'demo/app'), { recursive: true })
    writeFileSync(join(root, 'builder/src/a.ts'), 'builder'); writeFileSync(join(root, 'demo/app/a.php'), 'demo'); writeFileSync(join(root, 'package.json'), '{}')
    execFileSync('git', ['add', '.'], { cwd: root }); execFileSync('git', ['commit', '-qm', 'base'], { cwd: root })
    const commands = [{ command: 'node', args: ['--version'], cwd: '.', scope: 'builder' }, { command: 'node', args: ['--version'], cwd: '.', scope: 'demo' }]
    const initial = createCheckpoint({ cwd: root, storagePath })
    runVerification({ cwd: root, patchIdentity: initial.patchIdentity, base: initial.base, storagePath, commands, runner: () => 0 })
    writeFileSync(join(root, 'builder/src/a.ts'), 'builder changed')
    let reruns = 0
    const changedIdentity = computePatchIdentity(['builder/src/a.ts', 'demo/app/a.php', 'package.json'], (path) => readFileSync(join(root, path)))
    const builderOnly = runVerification({ cwd: root, patchIdentity: changedIdentity, currentPatchIdentity: () => changedIdentity, base: initial.base, storagePath, commands, resume: true, runner: () => { reruns += 1; return 0 } })
    assert.equal(reruns, 1)
    assert.deepEqual(builderOnly.skipped, [1])
    writeFileSync(join(root, 'package.json'), '{"shared":true}')
    reruns = 0
    const shared = runVerification({ cwd: root, patchIdentity: initial.patchIdentity, base: initial.base, storagePath, commands, resume: true, runner: () => { reruns += 1; return 0 } })
    assert.equal(reruns, 2)
    assert.deepEqual(shared.skipped, [])
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('scope version changes and untracked source additions invalidate reuse', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-scope-version-'))
  const storagePath = join(root, 'checkpoint.json')
  try {
    execFileSync('git', ['init', '-q'], { cwd: root }); execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root }); execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root })
    mkdirSync(join(root, 'builder/src'), { recursive: true }); writeFileSync(join(root, 'builder/src/a.ts'), 'builder'); execFileSync('git', ['add', '.'], { cwd: root }); execFileSync('git', ['commit', '-qm', 'base'], { cwd: root })
    const command = [{ command: 'node', args: ['--version'], cwd: '.', scope: 'builder' }]
    const initial = createCheckpoint({ cwd: root, storagePath }); runVerification({ cwd: root, patchIdentity: initial.patchIdentity, base: initial.base, storagePath, commands: command, runner: () => 0 })
    writeFileSync(join(root, 'builder/src/new.ts'), 'untracked')
    let reruns = 0
    runVerification({ cwd: root, patchIdentity: initial.patchIdentity, base: initial.base, storagePath, commands: command, resume: true, runner: () => { reruns += 1; return 0 } })
    assert.equal(reruns, 1)
    const checkpoint = JSON.parse(readFileSync(storagePath, 'utf8')); checkpoint.commands[0].scopeVersion = 0; writeFileSync(storagePath, JSON.stringify(checkpoint))
    reruns = 0
    runVerification({ cwd: root, patchIdentity: initial.patchIdentity, base: initial.base, storagePath, commands: command, resume: true, runner: () => { reruns += 1; return 0 } })
    assert.equal(reruns, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('resume refuses deleted or tampered output artifacts', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-artifact-'))
  const storagePath = join(root, 'checkpoint.json')
  try {
    execFileSync('git', ['init', '-q'], { cwd: root }); execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root }); execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root })
    mkdirSync(join(root, 'builder/src'), { recursive: true }); writeFileSync(join(root, 'builder/src/a.ts'), 'const value = 1'); execFileSync('git', ['add', '.'], { cwd: root }); execFileSync('git', ['commit', '-qm', 'base'], { cwd: root })
    const commands = [{ command: 'node', args: ['--version'], cwd: '.' }]
    const initial = createCheckpoint({ cwd: root, storagePath })
    runVerification({ patchIdentity: initial.patchIdentity, base: initial.base, storagePath, commands, runner: () => ({ exit: 0, output: 'stable' }) })
    const checkpoint = JSON.parse(readFileSync(storagePath, 'utf8'))
    writeFileSync(join(root, checkpoint.commands[0].outputArtifact), 'tampered')
    assert.equal(checkCheckpoint({ cwd: root, storagePath, commands }).ok, false)
    checkpoint.commands[0].outputArtifact = '../outside.log'
    writeFileSync(storagePath, JSON.stringify(checkpoint))
    assert.equal(checkCheckpoint({ cwd: root, storagePath, commands }).ok, false)
    checkpoint.commands[0].outputArtifact = 'link.log'
    symlinkSync(join(root, 'outside.log'), join(root, 'link.log'))
    writeFileSync(storagePath, JSON.stringify(checkpoint))
    assert.equal(checkCheckpoint({ cwd: root, storagePath, commands }).ok, false)
    let calls = 0
    runVerification({ patchIdentity: initial.patchIdentity, base: initial.base, storagePath, commands, resume: true, runner: () => { calls += 1; return 0 } })
    assert.equal(calls, 1)
    const repaired = JSON.parse(readFileSync(storagePath, 'utf8'))
    unlinkSync(join(root, repaired.commands[0].outputArtifact))
    assert.equal(checkCheckpoint({ cwd: root, storagePath, commands }).ok, false)
    runVerification({ patchIdentity: initial.patchIdentity, base: initial.base, storagePath, commands, resume: true, runner: () => { calls += 1; return 0 } })
    assert.equal(calls, 2)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('effective environment changes fingerprint without persisting secret values', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-environment-'))
  const storagePath = join(root, 'checkpoint.json')
  try {
    const commands = [{ command: 'node', args: ['--version'], cwd: '.', env: { FTB_BASE_REF: 'HEAD', SECRET_TOKEN: 'first' } }]
    runVerification({ patchIdentity: 'abc', storagePath, commands, runner: () => 0 })
    const first = JSON.parse(readFileSync(storagePath, 'utf8')).commands[0]
    assert.equal(first.environment.FTB_BASE_REF, 'HEAD')
    assert.equal(first.environment.SECRET_TOKEN, undefined)
    const secondPath = join(root, 'second.json')
    runVerification({ patchIdentity: 'abc', storagePath: secondPath, commands: [{ ...commands[0], env: { FTB_BASE_REF: 'HEAD', SECRET_TOKEN: 'second' } }], runner: () => 0 })
    const second = JSON.parse(readFileSync(secondPath, 'utf8')).commands[0]
    assert.notEqual(first.environmentFingerprint, second.environmentFingerprint)
    const orchestrationPath = join(root, 'orchestration.json')
    runVerification({ patchIdentity: 'abc', storagePath: orchestrationPath, commands: [{ ...commands[0], env: { npm_lifecycle_event: 'verify:local', npm_config_user_agent: 'npm-a' } }], runner: () => 0 })
    const orchestration = JSON.parse(readFileSync(orchestrationPath, 'utf8')).commands[0]
    const orchestrationSecondPath = join(root, 'orchestration-second.json')
    runVerification({ patchIdentity: 'abc', storagePath: orchestrationSecondPath, commands: [{ ...commands[0], env: { npm_lifecycle_event: 'other', npm_config_user_agent: 'npm-b' } }], runner: () => 0 })
    const orchestrationSecond = JSON.parse(readFileSync(orchestrationSecondPath, 'utf8')).commands[0]
    assert.equal(orchestration.environmentFingerprint, orchestrationSecond.environmentFingerprint)
    const semanticPath = join(root, 'semantic.json')
    runVerification({ patchIdentity: 'abc', storagePath: semanticPath, commands: [{ ...commands[0], env: { npm_config_registry: 'https://registry.example.test/one' } }], runner: () => 0 })
    const semantic = JSON.parse(readFileSync(semanticPath, 'utf8')).commands[0]
    const semanticSecondPath = join(root, 'semantic-second.json')
    runVerification({ patchIdentity: 'abc', storagePath: semanticSecondPath, commands: [{ ...commands[0], env: { npm_config_registry: 'https://registry.example.test/two' } }], runner: () => 0 })
    const semanticSecond = JSON.parse(readFileSync(semanticSecondPath, 'utf8')).commands[0]
    assert.notEqual(semantic.environmentFingerprint, semanticSecond.environmentFingerprint)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('runner detects concurrent edits at end-state and preserves failure signals', () => {
  let current = 'abc'
  const stale = runVerification({ patchIdentity: 'abc', currentPatchIdentity: () => current, commands: [{ command: 'node', args: ['ok'], cwd: '.' }], runner: () => { current = 'def' } })
  assert.equal(stale.stale, true)
  const signaled = runVerification({ patchIdentity: 'abc', currentPatchIdentity: () => 'abc', commands: [{ command: 'node', args: ['bad'], cwd: '.' }], runner: () => { const error = new Error('terminated'); error.signal = 'SIGTERM'; throw error } })
  assert.equal(signaled.commands[0].signal, 'SIGTERM')
  assert.equal(signaled.commands[0].exit, 143)
})

test('runner records a real child-process interruption without marking the checkpoint complete', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-signal-'))
  const storagePath = join(root, 'checkpoint.json')
  try {
    const result = runVerification({
      patchIdentity: 'abc',
      storagePath,
      commands: [{ command: process.execPath, args: ['-e', "process.kill(process.pid, 'SIGTERM')"], cwd: '.' }],
    })
    assert.equal(result.completed, false)
    assert.equal(result.commands[0].signal, 'SIGTERM')
    assert.equal(result.commands[0].exit, 143)
    assert.equal(JSON.parse(readFileSync(storagePath, 'utf8')).success, false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('resume reruns an interrupted real child while reusing the completed prior child', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-interrupted-resume-'))
  const storagePath = join(root, 'checkpoint.json')
  try {
    const interrupted = [{ command: process.execPath, args: ['-e', "process.exit(0)"], cwd: '.' }, { command: process.execPath, args: ['-e', "process.kill(process.pid, 'SIGTERM')"], cwd: '.' }]
    const first = runVerification({ patchIdentity: 'abc', storagePath, commands: interrupted })
    assert.equal(first.completed, false)
    const resumed = runVerification({ patchIdentity: 'abc', storagePath, commands: [{ ...interrupted[0] }, { command: process.execPath, args: ['-e', "process.exit(0)"], cwd: '.' }], resume: true })
    assert.deepEqual(resumed.skipped, [0])
    assert.equal(resumed.completed, true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('real child output is bounded to a file while remaining visible and capturing stderr', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-output-'))
  const storagePath = join(root, 'checkpoint.json')
  const output = 'x'.repeat(300_000)
  try {
    const result = runVerification({
      patchIdentity: 'abc', storagePath,
      commands: [{ command: process.execPath, args: ['-e', "process.stdout.write('x'.repeat(300000)); process.stderr.write('diagnostic')"], cwd: '.' }],
    })
    assert.equal(result.commands[0].exit, 0)
    const artifact = readFileSync(join(root, result.commands[0].outputArtifact), 'utf8')
    assert.match(artifact, /^x{300000}\ndiagnostic$/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('real noisy child never grows the supervisor capture file beyond its bound', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-noisy-'))
  const storagePath = join(root, 'checkpoint.json')
  const temporaryOutputPath = join(root, '.verification-0.stdout')
  try {
    const code = "const fs=require('node:fs'); const path=process.argv[1]; for(let i=0;i<160;i++){ process.stdout.write('z'.repeat(20000)); if(fs.existsSync(path)&&fs.statSync(path).size>1048576) process.exit(9); } process.stderr.write('stderr-retained')"
    const moduleUrl = pathToFileURL(fileURLToPath(new URL('./verification-checkpoint.mjs', import.meta.url))).href
    const childSource = `import { runVerification } from ${JSON.stringify(moduleUrl)}; const result = runVerification({ patchIdentity: 'abc', storagePath: ${JSON.stringify(storagePath)}, commands: [{ command: process.execPath, args: ['-e', ${JSON.stringify(code)}, ${JSON.stringify(temporaryOutputPath)}], cwd: '.' }] }); process.stdout.write('\\n'); console.log(JSON.stringify(result));`
    const childOutput = execFileSync(process.execPath, ['--input-type=module', '-e', childSource], { encoding: 'utf8', maxBuffer: 2 * 1_048_576 })
    const result = JSON.parse(childOutput.trim().split('\n').at(-1))
    assert.ok(Buffer.byteLength(childOutput) <= 2 * 1_048_576)
    assert.equal(result.commands[0].exit, 0)
    assert.equal(existsSync(temporaryOutputPath), false)
    assert.ok(result.commands[0].outputBytes <= 1_048_576)
    assert.match(readFileSync(join(root, result.commands[0].outputArtifact), 'utf8'), /stderr-retained$/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('real child failure stores bounded stdout and stderr diagnostics', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-failure-'))
  const storagePath = join(root, 'checkpoint.json')
  try {
    const result = runVerification({
      patchIdentity: 'abc', storagePath,
      commands: [{ command: process.execPath, args: ['-e', "process.stdout.write('out'); process.stderr.write('err'); process.exit(7)"], cwd: '.' }],
    })
    assert.equal(result.commands[0].exit, 7)
    assert.equal(readFileSync(join(root, result.commands[0].outputArtifact), 'utf8'), 'out\nerr')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('new checkpoint metadata rejects command-plan and safe-environment mismatches while legacy records remain valid', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-metadata-'))
  const storagePath = join(root, 'checkpoint.json')
  try {
    execFileSync('git', ['init', '-q'], { cwd: root }); execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root }); execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root })
    mkdirSync(join(root, 'builder/src'), { recursive: true }); writeFileSync(join(root, 'builder/src/a.ts'), 'const value = 1'); execFileSync('git', ['add', '.'], { cwd: root }); execFileSync('git', ['commit', '-qm', 'base'], { cwd: root })
    const commands = [{ command: 'node', args: ['--version'], cwd: '.', env: { APP_ENV: 'testing' } }]
    const initial = createCheckpoint({ cwd: root, storagePath })
    const first = runVerification({ patchIdentity: initial.patchIdentity, base: initial.base, storagePath, commands, runner: () => 0 })
    assert.equal(checkCheckpoint({ cwd: root, storagePath, commands: [...commands, { command: 'node', args: ['--help'], cwd: '.' }] }).ok, false)
    const checkpoint = JSON.parse(readFileSync(storagePath, 'utf8'))
    checkpoint.commands[0].environmentFingerprint = 'mismatch'
    checkpoint.commands[0].fingerprint = 'mismatch'
    writeFileSync(storagePath, JSON.stringify(checkpoint))
    assert.equal(checkpoint.commands.length, first.commands.length)
    assert.equal(checkCheckpoint({ cwd: root, storagePath, commands }).ok, false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('resume marks the checkpoint incomplete before rerunning a previously complete check', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-running-'))
  const storagePath = join(root, 'checkpoint.json')
  try {
    const commands = [{ command: 'node', args: ['--version'], cwd: '.' }]
    runVerification({ patchIdentity: 'abc', base: 'HEAD', storagePath, commands, runner: () => 0 })
    let observedIncomplete = false
    const changedCommands = [{ command: 'node', args: ['--version'], cwd: '.', env: { APP_ENV: 'testing' } }]
    runVerification({ patchIdentity: 'abc', base: 'HEAD', storagePath, commands: changedCommands, resume: true, runner: () => {
      observedIncomplete = JSON.parse(readFileSync(storagePath, 'utf8')).completed === false
      return 0
    } })
    assert.equal(observedIncomplete, true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('verification workflow persists failed repair budget and blocks a third identical retry', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-repair-budget-'))
  const storagePath = join(root, 'checkpoint.json')
  try {
    const command = [{ command: process.execPath, args: ['-e', 'process.exit(7)'], cwd: '.' }]
    const first = runVerification({ patchIdentity: 'abc', storagePath, commands: command, runner: () => 7 })
    const second = runVerification({ patchIdentity: 'abc', storagePath, commands: command, runner: () => 7 })
    const third = runVerification({ patchIdentity: 'abc', storagePath, commands: command, runner: () => { throw new Error('must not run') }, resume: true })
    assert.equal(first.commands[0].exit, 7)
    assert.equal(second.commands[0].exit, 7)
    assert.equal(third.commands[0].reason, 'repair_budget_exhausted')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('local profile selects exact inspector and table/density journeys', () => {
  const commands = browserCommands().map(({ args }) => args.join(' ')).join('\n')
  assert.match(commands, /ftb-032-coverage-manifest\.spec\.ts.*ftb-032-coverage-manifest-mcp\.spec\.ts/)
  assert.match(commands, /ftb-007-bridge\.spec\.ts/)
  assert.match(commands, /ftb-007-inspector\.spec\.ts/)
  assert.match(commands, /ftb-019-responsive-preview\.spec\.ts/)
  assert.match(commands, /ftb-033-critical-journey\.spec\.ts/)
  assert.match(commands, /ftb-033-visual-regression\.spec\.ts/)
  assert.match(commands, /ftb-182-unique-element-id\.spec\.ts/)
  assert.match(commands, /demo-showcase\.spec\.ts.*--grep tables showcase/)
  assert.match(commands, /theme-foundations\.spec\.ts.*--grep changes native Products, Orders, and Inventory table density immediately without requests/)
  assert.match(commands, /foundation-density-regression\.spec\.ts.*ftb-012-density-mcp\.spec\.ts/)
  assert.match(commands, /ftb-055-topbar-mcp\.spec\.ts/)
  assert.doesNotMatch(commands, /demo-showcase\.spec\.ts e2e\/theme-foundations\.spec\.ts/)
  assert.ok(browserCommands().find(({ id }) => id === 'browser-bridge-inspector')?.args.includes('e2e/ftb-007-inspector.spec.ts'))
  assert.ok(browserCommands().find(({ id }) => id === 'browser-editor-layout')?.args.includes('e2e/ftb-019-responsive-preview.spec.ts'))
  const browserChecks = verificationCommands().filter(({ scope }) => scope === 'browser')
  assert.equal(browserChecks.length, browserCommands().length)
  assert.equal(browserChecks.every(({ resumeReusable }) => resumeReusable === false), true)
  assert.equal(browserCommands().every(({ resumeReusable }) => resumeReusable === false), true)
})

test('FTB-033 harness and showcase changes select the critical journey and visual regression checks', () => {
  const harness = affectedBrowserChecks(['e2e/support/ftb-033-visual-fixture.ts', 'e2e/support/ftb-033-screenshots.css']).map(({ id }) => id)
  assert.ok(harness.includes('browser-critical-journey'))
  assert.ok(harness.includes('browser-visual-regression'))
  assert.ok(affectedBrowserChecks(['demo/resources/views/filament/pages/showcase/states-showcase.blade.php']).some(({ id }) => id === 'browser-visual-regression'))
  assert.ok(affectedBrowserChecks(['demo/database/seeders/EcommerceDemoSeeder.php']).some(({ id }) => id === 'browser-visual-regression'))
})

test('changed verification commands use bounded builder checks and skip full units', () => {
  const commands = verificationCommands({ changed: true, changedPaths: ['builder/src/App.vue'], changedSpecs: [] })
  assert.deepEqual(commands.map(({ id }) => id), ['lint', 'tooling', 'units-changed', 'builder-types', 'builder-build'])
  const units = commands.find(({ id }) => id === 'units-changed')
  assert.deepEqual(units.args, ['--prefix', 'builder', 'run', 'test:unit', '--', '--run', '--changed'])
  assert.equal(commands.some(({ args }) => args.includes('scripts/run-unit-tests.mjs')), false)
  assert.equal(commands.some(({ command }) => command === 'npx'), false)
  assert.equal(verificationCommands().some(({ id }) => id === 'units-changed'), false)
})

test('changed verification commands treat shared root changes as builder-affecting', () => {
  const commands = verificationCommands({ changed: true, changedPaths: ['package.json'], changedSpecs: [] })
  assert.deepEqual(commands.map(({ id }) => id), ['lint', 'tooling', 'units-changed', 'builder-types'])
})

test('changed verification commands scope e2e, demo, and empty selections', () => {
  const e2e = verificationCommands({ changed: true, changedPaths: ['e2e/support/helper.ts'], changedSpecs: ['e2e/ftb-002.spec.ts', 'e2e/ftb-001.spec.ts'] })
  assert.deepEqual(e2e.map(({ id }) => id).filter(Boolean), ['lint', 'tooling', 'e2e-types', 'browser-changed'])
  const browser = e2e.filter(({ command }) => command === 'npx')
  assert.equal(browser.length, 1)
  assert.deepEqual(browser[0].args, ['playwright', 'test', 'e2e/ftb-001.spec.ts', 'e2e/ftb-002.spec.ts', '--reporter=line'])
  assert.equal(e2e.some(({ args }) => args.includes('scripts/run-unit-tests.mjs')), false)

  const noSpecs = verificationCommands({ changed: true, changedPaths: ['e2e/notes.spec.ts'], changedSpecs: [] })
  assert.deepEqual(noSpecs.map(({ id }) => id), ['lint', 'tooling', 'e2e-types'])
  assert.equal(noSpecs.some(({ command }) => command === 'npx'), false)

  const demo = verificationCommands({ changed: true, changedPaths: ['demo/app/Models/Product.php'], changedSpecs: [] })
  assert.deepEqual(demo.map(({ id }) => id), ['lint', 'tooling', 'php'])

  const none = verificationCommands({ changed: true, changedPaths: [], changedSpecs: [] })
  assert.deepEqual(none.map(({ id }) => id), ['lint', 'tooling'])
})

test('changed browser commands include exactly the provided specs and empty lists disable browsers', () => {
  const commands = browserCommands({ changedSpecs: ['e2e/ftb-002.spec.ts', 'e2e/ftb-001.spec.ts'] })
  assert.equal(commands.length, 1)
  assert.deepEqual(commands[0].args, ['playwright', 'test', 'e2e/ftb-001.spec.ts', 'e2e/ftb-002.spec.ts', '--reporter=line'])
  assert.equal(commands[0].env.COMPOSE_E2E, '1')
  assert.equal(commands[0].resumeReusable, false)
  assert.deepEqual(browserCommands({ changedSpecs: [] }), [])
  assert.deepEqual(browserCommands({ changedSpecs: null }), browserCommands())
})

test('changed verification checkpoint path is separate from the full checkpoint', () => {
  const full = defaultStoragePath(process.cwd())
  const changed = defaultChangedStoragePath(process.cwd())
  assert.match(changed, /ftb-verification-checkpoint-changed\.json$/)
  assert.notEqual(changed, full)
})

test('changed checkpoint artifacts are distinct from full checkpoint artifacts', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-checkpoint-changed-artifacts-'))
  try {
    const commands = [{ command: process.execPath, args: ['-e', ''], cwd: '.' }]
    const full = runVerification({ patchIdentity: 'full', storagePath: join(root, 'ftb-verification-checkpoint.json'), commands, runner: () => ({ output: 'full' }) })
    const changed = runVerification({ patchIdentity: 'changed', storagePath: join(root, 'ftb-verification-checkpoint-changed.json'), commands, runner: () => ({ output: 'changed' }) })
    assert.notEqual(full.commands[0].outputArtifact, changed.commands[0].outputArtifact)
    assert.match(changed.commands[0].outputArtifact, /ftb-verification-changed-output-0\.log$/)
    assert.equal(readFileSync(join(root, full.commands[0].outputArtifact), 'utf8'), 'full')
    assert.equal(readFileSync(join(root, changed.commands[0].outputArtifact), 'utf8'), 'changed')
  } finally { rmSync(root, { recursive: true, force: true }) }
})
test('registry changes include every partition of the component suite', async () => {
  const {affectedBrowserChecks} = await import('./verification-checkpoint.mjs')
  const ids = affectedBrowserChecks(['builder/src/registry/theme-registry-catalog-support.ts']).map(entry=>entry.id)
  for (const id of ['browser-component-variants','browser-batch-inspector','browser-batch-native','browser-batch-owners']) assert.equal(ids.filter(value=>value===id).length,1,id)
})

test('explicit resume requires matching runtime and artifact, never reuses failures or stateful journeys', async () => {
  const {canResumeBrowser} = await import('./scoped-recovery.mjs')
  const saved = {id:'browser-visual-regression',completed:true,exit:0,runtimeIdentity:'same',timingHash:'intact'}
  assert.equal(canResumeBrowser(saved,true,'same','intact'),true)
  for (const change of [{exit:1},{completed:false},{id:'browser-pairing'},{id:'browser-batch-owners'},{id:'browser-ai-harness'},{timingHash:null}]) assert.equal(canResumeBrowser({...saved,...change},true,'same','intact'),false)
  for (const args of [[false,'same','intact'],[true,null,'intact'],[true,'changed','intact'],[true,'same','changed']]) assert.equal(canResumeBrowser(saved,...args),false)
})
test('a passed suite title cannot replace missing or duplicate target evidence', async () => {
  const {validateTargetEvidence} = await import('./scoped-recovery.mjs')
  const checkpoint={supported:{'form.control.text':{owner:'form.control.text',projection:'.fi-input',spec:'e2e/example.spec.ts',assertion:'forms'}},aliases:{}}
  const row={file:'example.spec.ts',title:'forms',status:'passed',targets:[]}
  assert.throws(()=>validateTargetEvidence(checkpoint,[row]),/form.control.text/)
  row.targets=['Light','Dark'].map(mode=>({id:'form.control.text',projection:'.fi-input',mode,kind:'paint'}))
  row.targets.push({id:'form.control.text',projection:'.fi-input',mode:'both',kind:'export'})
  assert.doesNotThrow(()=>validateTargetEvidence(checkpoint,[row]))
  row.targets.push(row.targets[0])
  assert.throws(()=>validateTargetEvidence(checkpoint,[row]),/form.control.text/)
})
