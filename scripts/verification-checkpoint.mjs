import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, relative, resolve } from 'node:path'
import { rootContractTestFiles, unitTestTimeoutMs } from './root-contracts.mjs'
import { reserveRepairAttempt, resetRepairBudget } from './repair-budget.mjs'
import { changedE2eSpecFiles, isE2eSpec } from './changed-e2e-specs.mjs'
import { checkInputs, checkEnvironment, deadline, deadlines, relevantInventory } from './verification-policy.mjs'
import { fileURLToPath } from 'node:url'
import { atomicJson, progressPath } from './verification-progress.mjs'

const repositoryRoot = process.cwd()
const checkpointFilename = 'ftb-verification-checkpoint.json'
const changedCheckpointFilename = 'ftb-verification-checkpoint-changed.json'
const fullUnitTimeoutMs = unitTestTimeoutMs
const signalExitCodes = { SIGINT: 130, SIGTERM: 143, SIGKILL: 137 }
const safeEnvironmentNames = new Set(['APP_ENV', 'APP_URL', 'CI', 'COMPOSE_BASE_URL', 'COMPOSE_E2E', 'FTB_BASE_REF', 'FTB_LOCAL_MCP_ENABLED', 'HOME', 'NODE_ENV', 'PATH', 'PLAYWRIGHT_BASE_URL', 'STANDARDS_BASE_REF'])
const maxOutputBytes = 1_048_576
const scopeVersion = 2
export const verificationPlanVersion = 1
export const reuseReason = Object.freeze({
  browserFreshnessRequired: 'browser_freshness_required',
  reusable: 'reusable',
  recordMissing: 'record_missing',
  previouslyFailed: 'previously_failed',
  previouslyIncomplete: 'previously_incomplete',
  scopeVersionChanged: 'scope_version_changed',
  inputFingerprintMissing: 'input_fingerprint_missing',
  patchIdentityChanged: 'patch_identity_changed',
  inputChanged: 'input_changed',
  commandChanged: 'command_changed',
  environmentChanged: 'environment_changed',
  fingerprintChanged: 'fingerprint_changed',
  artifactMissingOrTampered: 'artifact_missing_or_tampered',
})
const orchestrationEnvironmentNames = new Set(['INIT_CWD', 'OLDPWD', 'PWD', 'SHLVL', '_', 'npm_config_user_agent', 'npm_execpath', 'npm_lifecycle_event', 'npm_lifecycle_script', 'npm_node_execpath', 'npm_command'])
const supervisorPath = fileURLToPath(new URL('./check-supervisor.mjs', import.meta.url))

export function relevantPaths(cwd, base) {
  const baseline = gitNames(['ls-tree', '-r', '--name-only', base], cwd)
  const current = [...new Set([...gitNames(['ls-files'], cwd), ...gitNames(['ls-files', '--others', '--exclude-standard'], cwd)])]
  return [...new Set([...baseline, ...current])].filter(isRelevantPath).sort()
}

export function isRelevantPath(path) {
  return path === 'Jenkinsfile' || path === 'Dockerfile' || path === 'Dockerfile.dev' || path === 'playwright.config.ts' || path === 'builder/index.html' || path === 'builder/env.d.ts' || path.startsWith('tsconfig') || path.startsWith('phpunit') || path === 'demo/phpunit.xml' || path === 'package.json' || path === 'package-lock.json' || path === 'builder/package.json' || path === 'builder/package-lock.json' || path.startsWith('builder/tsconfig') || path === 'builder/vite.config.ts' || path === 'builder/vitest.config.ts' || path === 'demo/vite.config.js' || path === 'demo/composer.json' || path === 'demo/composer.lock' || path.startsWith('demo/bootstrap/') || path.startsWith('demo/package') || path.startsWith('demo/app/') || path.startsWith('demo/config/') || path.startsWith('demo/resources/') || path.startsWith('demo/database/') || path.startsWith('demo/routes/') || path.startsWith('demo/tests/') || path.startsWith('compose.') || path.startsWith('docker/') || path.startsWith('builder/src/') || path.startsWith('builder/scripts/') || (path.startsWith('e2e/') && (path.endsWith('.ts') || path.endsWith('.png') || path.endsWith('.css'))) || path.startsWith('scripts/')
}

export function computePatchIdentity(paths, readFile) {
  const hash = createHash('sha256')
  for (const path of [...new Set(paths)].filter(isRelevantPath).sort()) hash.update(path).update('\0').update(readFile(path)).update('\0')
  return hash.digest('hex')
}

export function computeWorkingIdentity({ cwd, base }) {
  const hash = createHash('sha256')
  // One tree lookup instead of a subprocess for every file on every status update.
  const tree = execFileSync('git', ['ls-tree', '-r', '-z', base], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const blobs = new Map(tree.split('\0').filter(Boolean).map(row => [row.slice(row.indexOf('\t') + 1), row.slice(0, row.indexOf('\t'))]))
  for (const path of relevantPaths(cwd, base)) {
    const baseline = blobs.get(path) ?? '<absent>'
    const current = existsSync(`${cwd}/${path}`) ? readFileSync(`${cwd}/${path}`) : Buffer.from('<deleted>')
    hash.update(path).update('\0').update(baseline).update('\0').update(current).update('\0')
  }
  return hash.digest('hex')
}

export function isStaleCheckpoint(expectedIdentity, currentIdentity) {
  return expectedIdentity !== currentIdentity
}

export function createCheckpoint(options = {}) {
  const cwd = options.cwd ?? repositoryRoot
  const storagePath = options.storagePath ?? defaultStoragePath(cwd)
  const base = options.base ?? readCheckpoint(storagePath)?.base ?? gitNames(['rev-parse', 'HEAD'], cwd)[0]
  const checkpoint = { base, patchIdentity: computeWorkingIdentity({ cwd, base }), completed: false, success: false, commands: [], expectedCommandCount: 0 }
  persistProgress(storagePath, checkpoint)
  return checkpoint
}

export function runVerification({ patchIdentity, currentPatchIdentity = () => patchIdentity, commands, runner = execFileSync, storagePath, resume = false, base, cwd = repositoryRoot, repairDecision = '' }) {
  const existing = storagePath ? readCheckpoint(storagePath) : null
  const results = []
  const skipped = []
  const started = Date.now()
  const progress = (status, current) => {
    if (runner !== execFileSync || cwd !== repositoryRoot || !existsSync('.git')) return
    atomicJson(progressPath(), { status, started, updated: Date.now(), current, pid: process.pid, completed: results.filter(r => r.exit === 0).map(r => r.id), remaining: commands.slice(results.length).map(c => c.id), timing: current === 'units' ? resolve('.git/ftb-local-units.json') : undefined })
  }
  const repairStatePath = storagePath ? `${storagePath}.repair-budget.json` : undefined
  persistProgress(storagePath, { ...(existing ?? {}), base: base ?? existing?.base, patchIdentity, endIdentity: undefined, commands: [], expectedCommandCount: commands.length, completed: false, success: false, running: true })
  for (const [index, entry] of commands.entries()) {
    progress('running', entry.id)
    const currentIdentity = resume ? currentPatchIdentity() : patchIdentity
    const metadata = commandMetadata(entry, currentIdentity, { cwd, base })
    const previous = existing?.commands?.[index]
    const scopedIdentity = typeof entry.scope === 'string' && entry.scope !== 'global'
    if (resume && (currentIdentity === patchIdentity || scopedIdentity) && isReusable(previous, metadata, storagePath, entry)) {
      results.push({ ...previous, id: entry.id, reused: true })
      skipped.push(index)
      continue
    }
    persistProgress(storagePath, { ...(existing ?? {}), base: base ?? existing?.base, patchIdentity, endIdentity: undefined, commands: results, expectedCommandCount: commands.length, completed: false, success: false, running: true })
    const budget = repairStatePath ? reserveRepairAttempt({ statePath: repairStatePath, signature: metadata.fingerprint, evidence: patchIdentity, decision: repairDecision }) : { allowed: true, reason: 'not_persisted' }
    const result = !budget.allowed
      ? { ...metadata, exit: 125, reason: budget.reason }
      : executeCommand(entry, runner, storagePath, index, metadata)
    results.push(result)
    if (repairStatePath && result.exit === 0) resetRepairBudget({ statePath: repairStatePath, signature: metadata.fingerprint, evidence: patchIdentity })
    persistProgress(storagePath, { ...(existing ?? {}), base: base ?? existing?.base, patchIdentity, endIdentity: patchIdentity, commands: results, expectedCommandCount: commands.length, completed: false, success: false })
    if (result.exit !== 0) break
  }
  const endIdentity = currentPatchIdentity()
  const stale = isStaleCheckpoint(patchIdentity, endIdentity)
  const completed = !stale && results.length === commands.length && results.every(({ exit }) => exit === 0)
  progress(completed ? 'passed' : 'failed', null)
  persistProgress(storagePath, { ...(existing ?? {}), base: base ?? existing?.base, patchIdentity, endIdentity, stale, commands: results, expectedCommandCount: commands.length, completed, success: completed, running: false })
  return { patchIdentity, endIdentity, stale, completed, commands: results, skipped }
}

export function commandMetadata(entry, patchIdentity, context = {}) {
  const argv = [entry.command, ...entry.args]
  const environment = safeEnvironment(entry.env)
  const effectiveEnvironment = context.environment ?? { ...process.env, ...entry.env }
  const environmentFingerprint = hash(JSON.stringify(Object.entries(effectiveEnvironment).filter(([name]) => !orchestrationEnvironmentNames.has(name)).sort(([left], [right]) => left.localeCompare(right)).map(([name, value]) => [name, hash(normalizeEnvironmentValue(name, String(value), entry.cwd))])))
  const runtime = { node: process.version, execPath: process.execPath, platform: process.platform, arch: process.arch }
  const inputFingerprint = computeInputFingerprint(entry, patchIdentity, context)
  const timeoutMs = deadline(entry)
  return { id: entry.id, argv, command: argv.join(' '), cwd: entry.cwd, environment, environmentFingerprint, runtime, timeoutMs, scope: entry.scope ?? 'global', scopeVersion, inputFingerprint, fingerprint: hash(JSON.stringify({ inputFingerprint, argv, cwd: entry.cwd, environmentFingerprint, runtime, scopeVersion, timeoutMs })) }
}

function computeInputFingerprint(entry, patchIdentity, { cwd = repositoryRoot, base } = {}) {
  if (base && entry.id && verificationCommands().some(command => command.id === entry.id)) {
    const paths = new Set([...gitNames(['ls-tree', '-r', '--name-only', base], cwd), ...gitNames(['ls-files', '-co', '--exclude-standard'], cwd)])
    const inputs = checkInputs(entry.id)
    const selected = Object.keys(relevantInventory(Object.fromEntries([...paths].map(path => [path, true])), inputs))
    const digest = createHash('sha256').update(base)
    for (const path of selected.sort()) {
      const file = resolve(cwd, path)
      digest.update(path).update('\0').update(existsSync(file) && lstatSync(file).isFile() ? readFileSync(file) : '<absent>').update('\0')
    }
    return digest.digest('hex')
  }
  if (!entry.scope || !base) return hash(JSON.stringify({ scope: 'global', patchIdentity }))
  const paths = scopedPaths(cwd, base, entry.scope)
  return computePatchIdentity(paths, (path) => existsSync(resolve(cwd, path)) ? readFileSync(resolve(cwd, path)) : Buffer.from('<deleted>'))
}

export function scopedPaths(cwd, base, scope) {
  const paths = relevantPaths(cwd, base)
  const shared = (path) => path === 'Jenkinsfile' || path === 'Dockerfile' || path === 'Dockerfile.dev' || path === 'playwright.config.ts' || path.startsWith('compose.') || path.startsWith('docker/') || path.startsWith('scripts/')
  if (scope === 'all') return paths
  if (scope === 'builder') return paths.filter((path) => shared(path) || path.startsWith('builder/') || path.startsWith('demo/resources/') || path === 'package.json' || path === 'package-lock.json')
  if (scope === 'demo') return paths.filter((path) => shared(path) || path.startsWith('demo/') || path === 'package.json' || path === 'package-lock.json')
  if (scope === 'browser') return paths
  return paths
}

function normalizeEnvironmentValue(name, value, cwd) {
  return value
}

function safeEnvironment(overrides = {}) {
  return Object.fromEntries([...safeEnvironmentNames].sort().flatMap((name) => {
    const value = overrides[name] ?? process.env[name]
    return value === undefined ? [] : [[name, value]]
  }))
}

function executeCommand(entry, runner, storagePath, index, metadata) {
  const started = process.hrtime.bigint()
  if (runner === execFileSync) return executeRealCommand(entry, storagePath, index, metadata)
  let exit = 0
  let signal
  let output = ''
  try {
    const result = runner(entry.command, entry.args, { cwd: entry.cwd, stdio: 'inherit', env: { ...process.env, ...entry.env } })
    if (result && typeof result === 'object') ({ exit = 0, signal, output = '' } = result)
    else if (typeof result === 'number') exit = result
    else if (Buffer.isBuffer(result)) output = result.toString('utf8')
    if (runner === execFileSync && output) process.stdout.write(output)
  } catch (error) {
    signal = error?.signal
    exit = typeof error?.status === 'number' ? error.status : signalExitCodes[signal] ?? 1
    output = [error?.stdout, error?.stderr].filter(Boolean).map((value) => value.toString()).join('\n')
  }
  const artifact = writeOutputArtifact(storagePath, index, output)
  return { ...metadata, exit, durationMs: Number(process.hrtime.bigint() - started) / 1e6, ...(signal ? { signal } : {}), ...(artifact ? { outputArtifact: artifact.path, outputHash: artifact.hash, outputBytes: artifact.bytes } : {}) }
}

function executeRealCommand(entry, storagePath, index, metadata) {
  const started = process.hrtime.bigint()
  if (!storagePath) {
    try { execFileSync(entry.command, entry.args, { cwd: entry.cwd, stdio: 'inherit', timeout: deadline(entry), env: checkEnvironment(entry.env) }); return { ...metadata, exit: 0 } }
    catch (error) { const signal = error?.signal; return { ...metadata, exit: typeof error?.status === 'number' ? error.status : signalExitCodes[signal] ?? 1, durationMs: Number(process.hrtime.bigint() - started) / 1e6, ...(signal ? { signal } : {}) } }
  }
  const directory = storagePath ? dirname(storagePath) : undefined
  if (directory) mkdirSync(directory, { recursive: true })
  const stdoutPath = directory ? resolve(directory, `.verification-${index}.stdout`) : undefined
  const stderrPath = directory ? resolve(directory, `.verification-${index}.stderr`) : undefined
  const statusPath = directory ? resolve(directory, `.verification-${index}.status`) : undefined
  let exit = 0
  let signal
  try {
    execFileSync(process.execPath, [supervisorPath, JSON.stringify({ command: entry.command, args: entry.args, cwd: entry.cwd, stdout: stdoutPath, stderr: stderrPath, status: statusPath, limit: maxOutputBytes, timeout: deadline(entry) })], { cwd: entry.cwd, stdio: 'inherit', timeout: deadline(entry) + deadlines.supervisorGrace, env: checkEnvironment(entry.env) })
  } catch (error) {
    signal = error?.signal
    exit = typeof error?.status === 'number' ? error.status : signalExitCodes[signal] ?? 1
  }
  const stdout = stdoutPath ? readBoundedOutput(stdoutPath) : ''
  const stderr = stderrPath ? readBoundedOutput(stderrPath) : ''
  if (statusPath && existsSync(statusPath)) {
    const status = JSON.parse(readFileSync(statusPath, 'utf8'))
    exit = typeof status.code === 'number' ? status.code : exit
    signal = status.signal ?? signal
    if (signal && status.code === null) exit = signalExitCodes[signal] ?? 1
  }
  if (stdoutPath) unlinkSync(stdoutPath)
  if (stderrPath) unlinkSync(stderrPath)
  if (statusPath && existsSync(statusPath)) unlinkSync(statusPath)
  const artifact = writeOutputArtifact(storagePath, index, stdout, stderr)
  return { ...metadata, exit, durationMs: Number(process.hrtime.bigint() - started) / 1e6, ...(signal ? { signal } : {}), ...(artifact ? { outputArtifact: artifact.path, outputHash: artifact.hash, outputBytes: artifact.bytes } : {}) }
}

export function reuseDecision(previous, metadata, storagePath, entry) {
  if (entry.resumeReusable === false) return { reusable: false, reason: reuseReason.browserFreshnessRequired }
  if (!previous) return { reusable: false, reason: reuseReason.recordMissing }
  if (previous.exit !== 0) return { reusable: false, reason: reuseReason.previouslyFailed }
  if (previous.completed === false) return { reusable: false, reason: reuseReason.previouslyIncomplete }
  if (previous.scopeVersion !== scopeVersion) return { reusable: false, reason: reuseReason.scopeVersionChanged }
  if (typeof previous.inputFingerprint !== 'string') return { reusable: false, reason: reuseReason.inputFingerprintMissing }
  if (previous.inputFingerprint !== metadata.inputFingerprint) return { reusable: false, reason: reuseReason.inputChanged }
  if (previous.argv?.join('\0') !== metadata.argv.join('\0') || previous.cwd !== metadata.cwd) return { reusable: false, reason: reuseReason.commandChanged }
  if (previous.environmentFingerprint !== metadata.environmentFingerprint) return { reusable: false, reason: reuseReason.environmentChanged }
  if (previous.fingerprint !== metadata.fingerprint) return { reusable: false, reason: reuseReason.fingerprintChanged }
  if (!artifactIsValid(previous, storagePath)) return { reusable: false, reason: reuseReason.artifactMissingOrTampered }
  return { reusable: true, reason: reuseReason.reusable }
}

function isReusable(previous, metadata, storagePath, entry) {
  return reuseDecision(previous, metadata, storagePath, entry).reusable
}

export function changedPaths(cwd, base) {
  const tracked = gitNames(['diff', '--name-only', '--diff-filter=ACMRD', base], cwd)
  const untracked = gitNames(['ls-files', '--others', '--exclude-standard'], cwd)
  const paths = [...new Set([...tracked, ...untracked])].sort()
  return {
    included: paths.filter(isRelevantPath),
    excluded: paths.filter((path) => !isRelevantPath(path)),
  }
}

export function explainCheckpoint(options = {}) {
  const cwd = options.cwd ?? repositoryRoot
  const storagePath = options.storagePath ?? defaultStoragePath(cwd)
  const checkpoint = readCheckpoint(storagePath)
  if (!checkpoint) return { ok: false, checkpointPath: storagePath, exists: false, reason: 'missing_checkpoint', checks: [] }
  const base = options.base ?? checkpoint.base
  const currentIdentity = computeWorkingIdentity({ cwd, base })
  const changed = changedPaths(cwd, base)
  const commands = options.commands ?? verificationCommands()
  const checks = commands.map((entry, index) => {
    const previous = checkpoint.commands?.[index]
    const scoped = typeof entry.scope === 'string' && entry.scope !== 'global'
    const metadata = commandMetadata(entry, currentIdentity, { cwd, base })
    const decision = !scoped && checkpoint.patchIdentity !== currentIdentity
      ? { reusable: false, reason: reuseReason.patchIdentityChanged }
      : reuseDecision(previous, metadata, storagePath, entry)
    return {
      id: entry.id ?? `check-${index + 1}`,
      argv: [entry.command, ...entry.args],
      cwd: entry.cwd,
      status: decision.reusable ? 'reusable' : 'rerun',
      reason: decision.reason,
      exit: previous?.exit,
      outputArtifact: previous?.outputArtifact,
    }
  })
  const result = checkCheckpoint({ cwd, storagePath, commands })
  return {
    ok: result.ok,
    checkpointPath: storagePath,
    exists: true,
    base,
    patchIdentity: checkpoint.patchIdentity,
    currentIdentity,
    stale: checkpoint.patchIdentity !== currentIdentity,
    complete: result.complete,
    includedChangedPaths: changed.included,
    excludedChangedPaths: changed.excluded,
    checks,
  }
}

function writeOutputArtifact(storagePath, index, output, errorOutput = '') {
  if (!storagePath) return undefined
  const directory = dirname(storagePath)
  mkdirSync(directory, { recursive: true })
  const artifactName = basename(storagePath) === changedCheckpointFilename ? `ftb-verification-changed-output-${index}.log` : `verification-output-${index}.log`
  const stdout = Buffer.from(String(output ?? ''))
  const stderr = Buffer.from(String(errorOutput ?? ''))
  const separator = stdout.length > 0 && stderr.length > 0 ? Buffer.from('\n') : Buffer.alloc(0)
  const retainedStderr = stderr.subarray(0, maxOutputBytes)
  const stdoutBudget = Math.max(0, maxOutputBytes - separator.length - retainedStderr.length)
  const safeOutput = Buffer.concat([stdout.subarray(0, stdoutBudget), separator, retainedStderr])
  const artifactPath = resolve(directory, artifactName)
  writeFileSync(artifactPath, safeOutput)
  return { path: relative(directory, artifactPath), hash: hash(safeOutput), bytes: safeOutput.byteLength }
}

function readBoundedOutput(path) {
  const fd = openSync(path, 'r')
  const buffer = Buffer.alloc(maxOutputBytes)
  const bytes = readSync(fd, buffer, 0, maxOutputBytes, 0)
  closeSync(fd)
  return buffer.subarray(0, bytes).toString('utf8')
}

export function artifactEvidence(storagePath, record) {
  if (!storagePath || typeof record?.outputArtifact !== 'string' || typeof record.outputHash !== 'string') return { ok: false, reason: 'missing_metadata' }
  const directory = resolve(dirname(storagePath))
  const artifactPath = resolve(directory, record.outputArtifact)
  if (artifactPath !== directory && !artifactPath.startsWith(`${directory}/`)) return { ok: false, reason: 'path_escape' }
  try {
    if (!existsSync(artifactPath)) return { ok: false, reason: 'missing' }
    if (lstatSync(artifactPath).isSymbolicLink()) return { ok: false, reason: 'symlink' }
    if (statSync(artifactPath).size > maxOutputBytes || record.outputBytes > maxOutputBytes) return { ok: false, reason: 'too_large' }
    const content = readFileSync(artifactPath)
    if (content.byteLength !== record.outputBytes) return { ok: false, reason: 'byte_mismatch' }
    return hash(content) === record.outputHash ? { ok: true, reason: 'valid' } : { ok: false, reason: 'hash_mismatch' }
  } catch { return { ok: false, reason: 'unreadable' } }
}

function artifactIsValid(record, storagePath) {
  return artifactEvidence(storagePath, record).ok
}

function persistProgress(storagePath, checkpoint) {
  if (!storagePath) return
  const temporaryPath = `${storagePath}.tmp-${process.pid}`
  mkdirSync(dirname(storagePath), { recursive: true })
  writeFileSync(temporaryPath, `${JSON.stringify(checkpoint, null, 2)}\n`)
  renameSync(temporaryPath, storagePath)
}

function hash(value) { return createHash('sha256').update(value).digest('hex') }

function fullVerificationCommands() {
  return [
    { id: 'lint', command: 'npm', args: ['run', 'lint:changed'], cwd: '.', scope: 'all' },
    { id: 'tooling', command: 'node', args: ['--test', ...rootContractTestFiles], cwd: '.', scope: 'all' },
    { id: 'wiring', command: 'npm', args: ['run', 'check:e2e-wiring'], cwd: '.', scope: 'all' },
    { id: 'registry', command: 'npm', args: ['run', 'check:registry'], cwd: '.', scope: 'builder' },
    { id: 'units', command: 'node', args: ['scripts/run-unit-tests.mjs'], cwd: '.', timeoutMs: deadlines.units, scope: 'all' },
    { id: 'trackers', command: 'npm', args: ['run', 'check:trackers'], cwd: '.', scope: 'trackers' },
    { id: 'builder-types', command: 'npm', args: ['--prefix', 'builder', 'run', 'type-check'], cwd: '.', scope: 'builder' },
    { id: 'e2e-types', command: 'npm', args: ['run', 'type-check:e2e'], cwd: '.', scope: 'paid-harness' },
    { id: 'builder-build', command: 'npm', args: ['--prefix', 'builder', 'run', 'build'], cwd: '.', scope: 'builder' },
    { id: 'php', command: 'composer', args: ['--working-dir=demo', 'test'], cwd: '.', scope: 'demo' },
    ...browserCommands().map((entry) => ({
      ...entry,
      scope: 'browser',
      resumeReusable: false,
    })),
  ]
}

function isChangedSharedPath(path) {
  return path === 'package.json' || path === 'package-lock.json' || path === 'playwright.config.ts' || path === 'Jenkinsfile' || path === 'Dockerfile' || path === 'Dockerfile.dev' || path.startsWith('tsconfig') || path.startsWith('compose.') || path.startsWith('docker/') || path.startsWith('scripts/')
}

export function verificationCommands({ changed = false, changedSpecs = null, changedPaths: changedFiles = null } = {}) {
  if (!changed) return fullVerificationCommands()
  const paths = changedFiles ?? changedPaths(repositoryRoot, process.env.FTB_BASE_REF || 'HEAD').included
  const specs = changedSpecs ?? changedE2eSpecFiles({ baseRef: process.env.FTB_BASE_REF, cwd: repositoryRoot })
  const impacted = affectedBrowserChecks(paths)
  const covered = new Set(impacted.flatMap(entry => entry.args))
  const builderAffected = paths.some((path) => path.startsWith('builder/') || isChangedSharedPath(path))
  const e2eAffected = paths.some((path) => path.startsWith('e2e/'))
  const demoAffected = paths.some((path) => path.startsWith('demo/'))
  const builderOwnAffected = paths.some((path) => path.startsWith('builder/'))
  const [lint, tooling] = fullVerificationCommands()
  return [
    lint,
    tooling,
    ...(builderAffected ? [
      { id: 'units-changed', command: 'npm', args: ['--prefix', 'builder', 'run', 'test:unit', '--', '--run', '--changed'], cwd: '.', scope: 'builder' },
      { id: 'builder-types', command: 'npm', args: ['--prefix', 'builder', 'run', 'type-check'], cwd: '.', scope: 'builder' },
    ] : []),
    ...(e2eAffected ? [{ id: 'e2e-types', command: 'npm', args: ['run', 'type-check:e2e'], cwd: '.', scope: 'paid-harness' }] : []),
    ...(builderOwnAffected ? [{ id: 'builder-build', command: 'npm', args: ['--prefix', 'builder', 'run', 'build'], cwd: '.', scope: 'builder' }] : []),
    ...(demoAffected ? [{ id: 'php', command: 'composer', args: ['--working-dir=demo', 'test'], cwd: '.', scope: 'demo' }] : []),
    ...[...impacted, ...browserCommands({ changedSpecs: specs.filter(spec => !covered.has(spec)) })].map(entry => ({ ...entry, scope: 'browser' })),
  ]
}

export function verificationPlan() {
  const checks = verificationCommands().map((entry) => ({
    id: entry.id,
    argv: [entry.command, ...entry.args],
    cwd: entry.cwd,
    scope: entry.scope ?? 'global',
    timeoutMs: deadline(entry),
    inputs: checkInputs(entry.id),
    resumeReusable: entry.resumeReusable !== false,
    environmentNames: Object.keys(entry.env ?? {}).sort(),
  }))
  return { version: verificationPlanVersion, checks, hash: hash(JSON.stringify({ version: verificationPlanVersion, checks })) }
}

export function deriveScopedPlan({ criteria, plan = verificationPlan() } = {}) {
  if (!Array.isArray(criteria) || criteria.length === 0) throw new Error('criteria must be a non-empty array')
  const canonicalIds = new Set(plan.checks.map((check) => check.id))
  const canonical = new Map(verificationCommands().map((check) => [check.id, check]))
  const criterionIds = new Set()
  const checkIds = new Set()
  const normalized = []
  for (const criterion of criteria) {
    if (typeof criterion?.id !== 'string' || criterion.id.trim() === '') throw new Error('criterion ID is required')
    if (criterionIds.has(criterion.id)) throw new Error(`duplicate criterion "${criterion.id}"`)
    if (!Array.isArray(criterion.assertions) || criterion.assertions.length === 0 || criterion.assertions.some((assertion) => typeof assertion !== 'string' || assertion.trim() === '')) throw new Error(`criterion "${criterion.id}" assertions are required`)
    if (!Array.isArray(criterion.checks) || criterion.checks.length === 0 || !criterion.checks.every(id => typeof id === 'string')) throw new Error(`criterion "${criterion.id}" checks are required`)
    criterionIds.add(criterion.id)
    const checks = []
    for (const id of criterion.checks.flatMap(expandCheckId)) {
      if (typeof id !== 'string' || !canonicalIds.has(id) || !canonical.has(id)) throw new Error(`unknown check "${String(id)}"`)
      checkIds.add(id)
      checks.push(id)
    }
    normalized.push({ id: criterion.id, assertions: [...criterion.assertions], checks })
  }
  if (checkIds.has('units')) {
    checkIds.add('registry')
    for (const criterion of normalized) {
      if (criterion.checks.includes('units') && !criterion.checks.includes('registry')) criterion.checks.push('registry')
    }
  }
  for (const criterion of normalized) {
    criterion.checks = [...browserClosure(criterion.checks)]
    for (const id of criterion.checks) checkIds.add(id)
  }
  const order = ['lint', 'wiring', 'registry', 'e2e-types', 'builder-types', 'browser-smoke', 'browser-clarity', 'browser-editor-layout', 'browser-export-ui', 'browser', 'tooling', 'units', 'builder-build', 'php']
  const rank = (id) => order.includes(id) ? order.indexOf(id) : id.startsWith('browser-') ? order.indexOf('browser') : order.length
  const commandIds = [...checkIds].sort((a, b) => rank(a) - rank(b))
  return { version: 1, criteria: normalized, commands: commandIds.map((id) => ({ ...canonical.get(id), argv: [canonical.get(id).command, ...canonical.get(id).args] })), criteriaMap: Object.fromEntries(normalized.map(({ id, checks }) => [id, checks])) }
}

export function readCriteriaFile(path) {
  const document = JSON.parse(readFileSync(path, 'utf8'))
  if (document?.version !== 1) throw new Error('criteria file version must be 1')
  return deriveScopedPlan({ criteria: document.criteria })
}

const exportChecks = ['browser-export-ui', 'browser-export-handoff', 'browser-export-consumer', 'browser-export-mcp', 'browser-export-tabs']
export function expandCheckId(id) { return id === 'browser-theme-export' ? exportChecks : [id] }
function browserClosure(checks) {
  const dependencies = {
    'browser-theme-export':exportChecks,
    'browser-coverage-manifest':['browser-component-variants','browser-chart-appearance'],
    'browser-component-variants':['browser-batch-inspector','browser-batch-native','browser-batch-owners'],
  }
  const ids = new Set(checks)
  for (const id of ids) for (const dependency of dependencies[id] ?? []) ids.add(dependency)
  return ids
}
const browserDependencies = [
  [/^(?:builder\/src\/registry\/coverage-|COVERAGE\.md$)/, ['browser-coverage-manifest']],
  [/^e2e\/support\/batch-b\.ts$/, ['browser-component-variants']],
  [/^builder\/src\/(?:components\/(?:BuilderShell|ToolbarMenu|EditorToolbar|EditorWorkspace|PreviewViewport)|styles\/(?:editor-responsive|dashboard-editor-layout))/, ['browser-editor-layout','browser-smoke']],
  [/^(?:builder\/src\/(?:utils\/(?:theme-css-export|fully-explicit-theme-export|tailwind-css-export|export-css-parser|theme-export-options-validation|theme-export-handoff-features|theme-export-handoff-constants|theme-handoff-export-validation|panel-provider-snippet|panel-provider-example|panel-branding-export|icon-export|theme-installation-guidance)|components\/(?:ThemeExportOptions|ThemeExportHandoff|EditorToolbar)|composables\/use-(?:builder-exports|theme-css-export-read|theme-handoff-export-read|theme-handoff-export|export-clipboard))|demo\/app\/Mcp\/(?:Tools\/LocalThemeExport|ThemeRelay\/ThemeExportQueryValidator))/, ['browser-theme-export']],
  [/^(?:builder\/src\/(?:components\/(?:ChartAppearance|ChartRenderer|ChartSeries|ChartType|ChartExport)|composables\/use-chart-|registry\/(?:chart-|filament-chart-|theme-registry)|utils\/(?:theme-relay-|vanilla-css-export-semantic|chart-))|demo\/(?:resources\/(?:views\/filament\/preview-|theme-registry\/filament-chart-|js\/preview-chart-)|app\/(?:Mcp\/Tools\/LocalThemeTokenOperation|Filament\/Widgets\/|Filament\/Pages\/Showcase\/ChartFixtures|Filament\/Support\/ChartFixture))|e2e\/support\/chart-(?:runtime|fixtures))/, ['browser-chart-appearance']],
  [/^(?:e2e\/support\/actual-ai|scripts\/(?:actual-ai|opencode-mcp-profile))/, ['browser-ai-harness']],
  [/^builder\/src\/(?:registry\/(?:component-|filament-component|theme-registry)|components\/ComponentVariant|composables\/use-component-variant|utils\/vanilla-css-export-semantic)/, ['browser-component-variants', 'browser-bridge-inspector']],
  [/^demo\/resources\/(?:views\/filament\/preview-bridge|theme-registry\/)/, ['browser-component-variants', 'browser-bridge-inspector', 'browser-unique-id']],
  [/unique-element-id/, ['browser-unique-id']],
  [/^builder\/src\/.*(?:theme-relay|ThemePairing)/, ['browser-pairing', 'browser-topbar-relay', 'browser-component-variants']],
  [/^(?:builder\/(?:public\/clarity|src\/(?:composables\/use-clarity-|components\/(?:Analytics|Advanced|Editor|BuilderShell|Preview|Theme|LocalTheme|ToolbarMenu)|(?:models|utils)\/(?:analytics-|clarity-)))|demo\/(?:app\/(?:Http\/Controllers\/AnalyticsConfigController|Support\/Analytics)|config\/analytics\.php|routes\/api\.php|resources\/views\/filament\/preview-bridge)|compose\.prod\.yaml|e2e\/(?:support\/toolbar|ftb-036-clarity-analytics\.spec\.ts))/, ['browser-clarity']],
  [/^(?:e2e\/support\/toolbar|builder\/src\/components\/ToolbarMenu)/, exportChecks],
  [/^e2e\/(?:support\/ftb-033-|ftb-033-)/, ['browser-critical-journey', 'browser-visual-regression']],
  [/^demo\/(?:app\/Filament\/Pages\/Showcase\/|resources\/views\/filament\/pages\/showcase\/|database\/seeders\/EcommerceDemoSeeder\.php)/, ['browser-visual-regression']],
]

export function affectedBrowserChecks(paths) {
  const ids = browserClosure(browserDependencies.flatMap(([pattern, targets]) => paths.some(path => pattern.test(path)) ? targets : []))
  return browserCommands().filter(entry => ids.has(entry.id))
}

export function browserCommands({ changedSpecs = null } = {}) {
  const env = { COMPOSE_E2E: '1' }
  if (changedSpecs !== null) {
    const specs = [...new Set(changedSpecs.filter(isE2eSpec))].sort()
    return specs.length === 0 ? [] : [{ id: 'browser-changed', command: 'npx', args: ['playwright', 'test', ...specs, '--reporter=line'], cwd: '.', env, resumeReusable: false }]
  }
  const checks = [
    ...[
      ['browser-smoke', 'e2e/smoke.spec.ts'],
      ['browser-export-ui', 'e2e/export-menu-accepted-style.spec.ts', 'e2e/editor-toolbar-simplification.spec.ts'],
      ['browser-export-consumer', 'e2e/ftb-025-theme-export.spec.ts'],
      ['browser-export-mcp', 'e2e/ftb-025-theme-export-mcp.spec.ts', 'e2e/ftb-026-export-handoff-mcp.spec.ts'],
      ['browser-export-handoff', 'e2e/ftb-026-export-handoff.spec.ts', '--grep', 'exports per-draft'],
      ['browser-export-tabs', 'e2e/ftb-026-export-handoff.spec.ts', '--grep-invert', 'exports per-draft'],
    ].map(([id,...specs]) => ({ id, command:'npx', args:['playwright','test',...specs], cwd:'.', env, resumeReusable:false })),
    { id: 'browser-coverage-manifest', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-032-coverage-manifest.spec.ts', 'e2e/ftb-032-coverage-manifest-mcp.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    ...[
      ['browser-batch-inspector','--grep','Inspector edits paint'],
      ['browser-batch-native','--grep','native form variants|batch B native|support aliases|support variants'],
      ['browser-batch-owners','--grep','paired semantic owners|MCP discovers verified support'],
      ['browser-component-variants','--grep-invert','Inspector edits paint|native form variants|batch B native|support aliases|support variants|paired semantic owners|MCP discovers verified support'],
    ].map(([id,flag,pattern])=>({id,command:'npx',args:['playwright','test','e2e/ftb-071-component-variants.spec.ts',flag,pattern],cwd:'.',env,resumeReusable:false})),
    { id: 'browser-chart-appearance', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-072-chart-appearance.spec.ts', 'e2e/ftb-072-chart-rendering.spec.ts', 'e2e/ftb-072-chart-mcp.spec.ts', 'e2e/ftb-073-chart-series-variants.spec.ts', 'e2e/ftb-073-chart-mcp.spec.ts', 'e2e/ftb-074-chart-fixtures.spec.ts', 'e2e/ftb-075-chart-export.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-editor-layout', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-050-editor-layout.spec.ts', 'e2e/ftb-019-responsive-preview.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-bridge-inspector', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-007-bridge.spec.ts', 'e2e/ftb-007-inspector.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-critical-journey', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-033-critical-journey.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-visual-regression', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-033-visual-regression.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-unique-id', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-182-unique-element-id.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-demo-tables', command: 'npx', args: ['playwright', 'test', 'e2e/demo-showcase.spec.ts', '--grep', 'tables showcase', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-density-native', command: 'npx', args: ['playwright', 'test', 'e2e/theme-foundations.spec.ts', '--grep', 'changes native Products, Orders, and Inventory table density immediately without requests', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-contrast-guidance', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-031-contrast-guidance.spec.ts', 'e2e/ftb-031-contrast-guidance-mcp.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-density-mcp', command: 'npx', args: ['playwright', 'test', 'e2e/foundation-density-regression.spec.ts', 'e2e/ftb-012-density-mcp.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-topbar-relay', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-055-topbar-mcp.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-pairing', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-183-pair-approval-diagnostics.spec.ts', 'e2e/pairing-copy-countdown.spec.ts', 'e2e/relay-binding-status.spec.ts', 'e2e/relay-menu-persistence.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-ai-harness', command: 'npx', args: ['playwright', 'test', 'e2e/actual-ai-harness-preflight.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-text-editors-a', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-056-text-color-editors-a.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-text-editors-b', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-056-text-color-editors-b.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-text-editors-c', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-056-text-color-editors-c.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-text-forms', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-056-text-color-forms.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-text-layouts', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-056-text-color-layouts.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-text-navigation', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-056-text-color-navigation.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-text-surfaces', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-056-text-color-surfaces.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-text-mcp', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-056-text-target-mcp.spec.ts', 'e2e/ftb-056-text-target-mcp-operations.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-theme-presets', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-020-theme-presets.spec.ts', 'e2e/tools-menu-style.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-custom-css', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-023-custom-css.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-theme-sharing', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-029-theme-sharing.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-resource-badges', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-041-resource-badges.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { id: 'browser-clarity', command: 'npx', args: ['playwright', 'test', 'e2e/ftb-036-clarity-analytics.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
  ]
  return checks.map((entry) => ({ ...entry, args: entry.args.filter(arg => arg !== '--reporter=line'), timeoutMs: deadline(entry) }))
}

export function checkCheckpoint(options = {}) {
  const cwd = options.cwd ?? repositoryRoot
  const storagePath = options.storagePath ?? defaultStoragePath(cwd)
  const checkpoint = readCheckpoint(storagePath)
  if (!checkpoint) return { ok: false, reason: 'missing_checkpoint' }
  const currentIdentity = computeWorkingIdentity({ cwd, base: checkpoint.base })
  const modern = checkpoint.commands.length > 0 && checkpoint.commands.every((record) => record.fingerprint !== undefined && record.inputFingerprint !== undefined && record.scopeVersion === scopeVersion)
  const commandMatch = options.commands === undefined || !modern || (checkpoint.commands.length === options.commands.length && checkpoint.commands.every((record, index) => {
    const expected = options.commands[index]
    return expected !== undefined && record.fingerprint === commandMetadata(expected, checkpoint.patchIdentity, { cwd, base: checkpoint.base }).fingerprint
  }))
  const artifactsMatch = !modern || checkpoint.commands.every((record) => artifactIsValid(record, storagePath))
  const complete = modern && checkpoint.completed === true && checkpoint.success === true && checkpoint.commands.length === checkpoint.expectedCommandCount && checkpoint.expectedCommandCount > 0 && checkpoint.commands.every(({ exit }) => exit === 0 && typeof exit === 'number') && checkpoint.endIdentity === checkpoint.patchIdentity && commandMatch && artifactsMatch
  return { ok: complete && !isStaleCheckpoint(checkpoint.patchIdentity, currentIdentity), base: checkpoint.base, patchIdentity: checkpoint.patchIdentity, currentIdentity, complete }
}

function readCheckpoint(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')) } catch { return null }
}

export function defaultStoragePath(cwd = repositoryRoot) {
  const gitPath = execFileSync('git', ['rev-parse', '--git-path', checkpointFilename], { cwd, encoding: 'utf8' }).trim()
  return resolve(cwd, gitPath)
}

export function defaultChangedStoragePath(cwd = repositoryRoot) {
  const gitPath = execFileSync('git', ['rev-parse', '--git-path', changedCheckpointFilename], { cwd, encoding: 'utf8' }).trim()
  return resolve(cwd, gitPath)
}

export function compactSummary(evidence, storagePath) {
  return {
    status: evidence.completed ? 'passed' : evidence.stale ? 'stale' : 'failed',
    count: evidence.commands.length,
    skipped: evidence.skipped.length,
    ...(evidence.commands.some((command) => command.id) ? { checks: evidence.commands.map((command) => ({ id: command.id, status: command.exit === 0 ? (command.reused ? 'reused' : 'passed') : 'failed', durationMs: command.durationMs, ...(command.exit === 0 ? {} : { exit: command.exit }), ...(command.outputArtifact ? { artifact: command.outputArtifact } : {}) })) } : {}),
    artifactPath: storagePath,
  }
}

function gitNames(args, cwd = repositoryRoot) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).split('\n').filter(Boolean)
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const mode = process.argv[2] ?? 'run'
  const changedRequested = process.argv.includes('--changed')
  const criteriaArgument = process.argv.find((argument) => argument === '--criteria-file')
  if (mode === 'diagnose') {
    const ids = process.argv.slice(3)
    const checks = browserCommands().filter(c => ids.includes(c.id))
    if (!checks.length || checks.length !== new Set(ids).size) throw new Error('Provide canonical browser check IDs')
    for (const {command,args,env} of checks) execFileSync(command,args,{stdio:'inherit',env:checkEnvironment(env)})
    process.exit(0)
  }
  const criteriaPathArgument = criteriaArgument ? process.argv[process.argv.indexOf(criteriaArgument) + 1] : undefined
  if (criteriaArgument && (!criteriaPathArgument || criteriaPathArgument.startsWith('--'))) {
    console.error('verification-checkpoint: --criteria-file requires a path')
    process.exitCode = 2
  } else if (criteriaArgument) {
    try {
      const scoped = readCriteriaFile(resolve(repositoryRoot, criteriaPathArgument))
      const storagePath = resolve(repositoryRoot, '.git/ftb-verification-checkpoint-scoped.json')
      const base = gitNames(['rev-parse', 'HEAD'], repositoryRoot)[0]
      const initial = { base, patchIdentity: computeWorkingIdentity({ cwd: repositoryRoot, base }) }
      const decisionArgument = process.argv.find((argument) => argument.startsWith('--repair-decision='))
      const evidence = runVerification({ patchIdentity: initial.patchIdentity, currentPatchIdentity: () => computeWorkingIdentity({ cwd: repositoryRoot, base }), commands: scoped.commands, storagePath, resume: process.argv.includes('--resume'), base, repairDecision: decisionArgument?.slice('--repair-decision='.length) ?? '' })
      const final = { ...initial, ...evidence, scope: { criteriaFile: criteriaPathArgument, criteria: scoped.criteria } }
      console.log(process.argv.includes('--json') ? JSON.stringify(final, null, 2) : JSON.stringify(compactSummary(evidence, storagePath)))
      process.exitCode = evidence.stale ? 2 : evidence.commands.at(-1)?.exit ?? 0
    } catch (error) {
      console.error(`verification-checkpoint: ${error instanceof Error ? error.message : String(error)}`)
      process.exitCode = 2
    }
  } else if (changedRequested) {
    const storagePath = defaultChangedStoragePath(repositoryRoot)
    const base = process.env.FTB_BASE_REF || gitNames(['rev-parse', 'HEAD'], repositoryRoot)[0]
    const initial = { base, patchIdentity: computeWorkingIdentity({ cwd: repositoryRoot, base }) }
    const changedFiles = changedPaths(repositoryRoot, base).included
    const changedSpecs = changedE2eSpecFiles({ baseRef: process.env.FTB_BASE_REF, cwd: repositoryRoot })
    const commands = verificationCommands({ changed: true, changedSpecs, changedPaths: changedFiles })
    const decisionArgument = process.argv.find((argument) => argument.startsWith('--repair-decision='))
    const evidence = runVerification({ patchIdentity: initial.patchIdentity, currentPatchIdentity: () => computeWorkingIdentity({ cwd: repositoryRoot, base: initial.base }), commands, storagePath, resume: process.argv.includes('--resume'), base: initial.base, repairDecision: decisionArgument?.slice('--repair-decision='.length) ?? '' })
    const final = { ...initial, ...evidence }
    if (process.argv.includes('--json')) console.log(JSON.stringify(final, null, 2))
    else console.log(JSON.stringify(compactSummary(evidence, storagePath)))
    process.exitCode = evidence.stale ? 2 : evidence.commands.at(-1)?.exit ?? 0
  } else if (mode === 'identity') {
    const existing = readCheckpoint(defaultStoragePath())
    const base = existing?.base ?? gitNames(['rev-parse', 'HEAD'], repositoryRoot)[0]
    console.log(JSON.stringify({ base, patchIdentity: computeWorkingIdentity({ cwd: repositoryRoot, base }) }, null, 2))
  } else if (mode === 'check') {
    const result = checkCheckpoint({ commands: verificationCommands() })
    console.log(JSON.stringify(result, null, 2))
    process.exitCode = result.ok ? 0 : 2
  } else if (mode === 'plan') {
    console.log(JSON.stringify(verificationPlan(), null, 2))
  } else if (mode === 'status' || mode === 'explain') {
    console.log(JSON.stringify(explainCheckpoint(), null, 2))
  } else if (mode === 'browser') {
    const evidence = runVerification({ patchIdentity: 'browser', commands: browserCommands() })
    process.exitCode = evidence.commands.at(-1)?.exit ?? 0
  } else if (mode === 'profile') {
    if (process.argv[3] === 'unit-timeout') console.log(fullUnitTimeoutMs)
    else console.log(JSON.stringify({ fullUnitTimeoutMs, browserCommands: browserCommands().map(({ command, args }) => [command, ...args]) }))
  } else {
    const existing = readCheckpoint(defaultStoragePath())
    const base = existing?.base ?? gitNames(['rev-parse', 'HEAD'], repositoryRoot)[0]
    const initial = { base, patchIdentity: computeWorkingIdentity({ cwd: repositoryRoot, base }) }
    const decisionArgument = process.argv.find((argument) => argument.startsWith('--repair-decision='))
    const evidence = runVerification({ patchIdentity: initial.patchIdentity, currentPatchIdentity: () => computeWorkingIdentity({ cwd: repositoryRoot, base: initial.base }), commands: verificationCommands(), storagePath: defaultStoragePath(), resume: process.argv.includes('--resume'), base: initial.base, repairDecision: decisionArgument?.slice('--repair-decision='.length) ?? '' })
    const final = { ...initial, ...evidence }
    if (process.argv.includes('--json')) console.log(JSON.stringify(final, null, 2))
    else console.log(JSON.stringify(compactSummary(evidence, defaultStoragePath())))
    process.exitCode = evidence.stale ? 2 : evidence.commands.at(-1)?.exit ?? 0
  }
}
