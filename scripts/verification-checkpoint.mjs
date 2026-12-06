import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { rootContractTestFiles, unitTestTimeoutMs } from './root-contracts.mjs'
import { reserveRepairAttempt, resetRepairBudget } from './repair-budget.mjs'

const repositoryRoot = process.cwd()
const checkpointFilename = 'ftb-verification-checkpoint.json'
const fullUnitTimeoutMs = unitTestTimeoutMs
const signalExitCodes = { SIGINT: 130, SIGTERM: 143, SIGKILL: 137 }
const safeEnvironmentNames = new Set(['APP_ENV', 'APP_URL', 'CI', 'COMPOSE_BASE_URL', 'COMPOSE_E2E', 'FTB_BASE_REF', 'FTB_LOCAL_MCP_ENABLED', 'HOME', 'NODE_ENV', 'PATH', 'PLAYWRIGHT_BASE_URL', 'STANDARDS_BASE_REF'])
const maxOutputBytes = 1_048_576
const scopeVersion = 1
const orchestrationEnvironmentNames = new Set(['INIT_CWD', 'OLDPWD', 'PWD', 'SHLVL', '_', 'npm_config_user_agent', 'npm_execpath', 'npm_lifecycle_event', 'npm_lifecycle_script', 'npm_node_execpath', 'npm_command'])
const supervisorSource = `import { createWriteStream, writeFileSync } from 'node:fs'; import { spawn } from 'node:child_process'; const spec = JSON.parse(process.argv[1]); const outputs = { stdout: createWriteStream(spec.stdout), stderr: createWriteStream(spec.stderr) }; const sizes = { stdout: 0, stderr: 0 }; let visible = 0; const child = spawn(spec.command, spec.args, { cwd: spec.cwd, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] }); const copy = (name, stream) => { stream.on('data', (chunk) => { const room = spec.limit - sizes[name]; if (room > 0) { outputs[name].write(room >= chunk.length ? chunk : chunk.subarray(0, room)); sizes[name] += Math.min(room, chunk.length); } const visibleRoom = spec.limit - visible; if (visibleRoom > 0) { process[name].write(visibleRoom >= chunk.length ? chunk : chunk.subarray(0, visibleRoom)); visible += Math.min(visibleRoom, chunk.length); } }); }; copy('stdout', child.stdout); copy('stderr', child.stderr); child.on('close', (code, signal) => { outputs.stdout.end(); outputs.stderr.end(); writeFileSync(spec.status, JSON.stringify({ code, signal, sizes })); }); child.on('error', (error) => { writeFileSync(spec.status, JSON.stringify({ code: 1, signal: null, error: String(error.message).slice(0, 200), sizes })); });`

export function relevantPaths(cwd, base) {
  const baseline = gitNames(['ls-tree', '-r', '--name-only', base], cwd)
  const current = [...new Set([...gitNames(['ls-files'], cwd), ...gitNames(['ls-files', '--others', '--exclude-standard'], cwd)])]
  return [...new Set([...baseline, ...current])].filter(isRelevantPath).sort()
}

export function isRelevantPath(path) {
  return path === 'Jenkinsfile' || path === 'Dockerfile' || path === 'Dockerfile.dev' || path === 'playwright.config.ts' || path === 'builder/index.html' || path === 'builder/env.d.ts' || path.startsWith('tsconfig') || path.startsWith('phpunit') || path === 'demo/phpunit.xml' || path === 'package.json' || path === 'package-lock.json' || path === 'builder/package.json' || path === 'builder/package-lock.json' || path.startsWith('builder/tsconfig') || path === 'builder/vite.config.ts' || path === 'builder/vitest.config.ts' || path === 'demo/vite.config.js' || path === 'demo/composer.json' || path === 'demo/composer.lock' || path.startsWith('demo/bootstrap/') || path.startsWith('demo/package') || path.startsWith('demo/app/') || path.startsWith('demo/config/') || path.startsWith('demo/resources/') || path.startsWith('demo/database/') || path.startsWith('demo/routes/') || path.startsWith('demo/tests/') || path.startsWith('compose.') || path.startsWith('docker/') || path.startsWith('builder/src/') || path.startsWith('builder/scripts/') || (path.startsWith('e2e/') && path.endsWith('.ts')) || path.startsWith('scripts/')
}

export function computePatchIdentity(paths, readFile) {
  const hash = createHash('sha256')
  for (const path of [...new Set(paths)].filter(isRelevantPath).sort()) hash.update(path).update('\0').update(readFile(path)).update('\0')
  return hash.digest('hex')
}

export function computeWorkingIdentity({ cwd, base }) {
  const hash = createHash('sha256')
  for (const path of relevantPaths(cwd, base)) {
    const baseline = gitContent(cwd, base, path)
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
  const repairStatePath = storagePath ? `${storagePath}.repair-budget.json` : undefined
  persistProgress(storagePath, { ...(existing ?? {}), base: base ?? existing?.base, patchIdentity, endIdentity: undefined, commands: [], expectedCommandCount: commands.length, completed: false, success: false, running: true })
  for (const [index, entry] of commands.entries()) {
    const currentIdentity = resume ? currentPatchIdentity() : patchIdentity
    const metadata = commandMetadata(entry, currentIdentity, { cwd, base })
    const previous = existing?.commands?.[index]
    const scopedIdentity = typeof entry.scope === 'string' && entry.scope !== 'global'
    if (resume && (currentIdentity === patchIdentity || scopedIdentity) && isReusable(previous, metadata, storagePath, entry)) {
      results.push(previous)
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
  persistProgress(storagePath, { ...(existing ?? {}), base: base ?? existing?.base, patchIdentity, endIdentity, stale, commands: results, expectedCommandCount: commands.length, completed, success: completed, running: false })
  return { patchIdentity, endIdentity, stale, completed, commands: results, skipped }
}

function commandMetadata(entry, patchIdentity, context = {}) {
  const argv = [entry.command, ...entry.args]
  const environment = safeEnvironment(entry.env)
  const effectiveEnvironment = { ...process.env, ...entry.env }
  const environmentFingerprint = hash(JSON.stringify(Object.entries(effectiveEnvironment).filter(([name]) => !orchestrationEnvironmentNames.has(name)).sort(([left], [right]) => left.localeCompare(right)).map(([name, value]) => [name, hash(normalizeEnvironmentValue(name, String(value), entry.cwd))])))
  const runtime = { node: process.version, execPath: process.execPath, platform: process.platform, arch: process.arch }
  const inputFingerprint = computeInputFingerprint(entry, patchIdentity, context)
  return { argv, command: argv.join(' '), cwd: entry.cwd, environment, environmentFingerprint, runtime, scope: entry.scope ?? 'global', scopeVersion, inputFingerprint, fingerprint: hash(JSON.stringify({ inputFingerprint, argv, cwd: entry.cwd, environmentFingerprint, runtime, scopeVersion })) }
}

function computeInputFingerprint(entry, patchIdentity, { cwd = repositoryRoot, base } = {}) {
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
  if (name !== 'PATH') return value
  const root = resolve(repositoryRoot, cwd)
  const generatedPathEntries = new Set([resolve(repositoryRoot, 'node_modules/.bin'), resolve(repositoryRoot, 'builder/node_modules/.bin'), resolve(root, 'node_modules/.bin')])
  return value.split(':').filter((entry) => !generatedPathEntries.has(entry)).join(':')
}

function safeEnvironment(overrides = {}) {
  return Object.fromEntries([...safeEnvironmentNames].sort().flatMap((name) => {
    const value = overrides[name] ?? process.env[name]
    return value === undefined ? [] : [[name, value]]
  }))
}

function executeCommand(entry, runner, storagePath, index, metadata) {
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
  return { ...metadata, exit, ...(signal ? { signal } : {}), ...(artifact ? { outputArtifact: artifact.path, outputHash: artifact.hash, outputBytes: artifact.bytes } : {}) }
}

function executeRealCommand(entry, storagePath, index, metadata) {
  if (!storagePath) {
    try { execFileSync(entry.command, entry.args, { cwd: entry.cwd, stdio: 'inherit', env: { ...process.env, ...entry.env } }); return { ...metadata, exit: 0 } }
    catch (error) { const signal = error?.signal; return { ...metadata, exit: typeof error?.status === 'number' ? error.status : signalExitCodes[signal] ?? 1, ...(signal ? { signal } : {}) } }
  }
  const directory = storagePath ? dirname(storagePath) : undefined
  if (directory) mkdirSync(directory, { recursive: true })
  const stdoutPath = directory ? resolve(directory, `.verification-${index}.stdout`) : undefined
  const stderrPath = directory ? resolve(directory, `.verification-${index}.stderr`) : undefined
  const statusPath = directory ? resolve(directory, `.verification-${index}.status`) : undefined
  let exit = 0
  let signal
  try {
    execFileSync(process.execPath, ['--input-type=module', '-e', supervisorSource, JSON.stringify({ command: entry.command, args: entry.args, cwd: entry.cwd, stdout: stdoutPath, stderr: stderrPath, status: statusPath, limit: maxOutputBytes })], { cwd: entry.cwd, stdio: 'inherit', env: { ...process.env, ...entry.env } })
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
    if (signal && exit === 0) exit = signalExitCodes[signal] ?? 1
  }
  if (stdoutPath) unlinkSync(stdoutPath)
  if (stderrPath) unlinkSync(stderrPath)
  if (statusPath && existsSync(statusPath)) unlinkSync(statusPath)
  const artifact = writeOutputArtifact(storagePath, index, stdout, stderr)
  return { ...metadata, exit, ...(signal ? { signal } : {}), ...(artifact ? { outputArtifact: artifact.path, outputHash: artifact.hash, outputBytes: artifact.bytes } : {}) }
}

function isReusable(previous, metadata, storagePath, entry) {
  return entry.resumeReusable !== false && previous?.exit === 0 && previous.completed !== false && previous.scopeVersion === scopeVersion && typeof previous.inputFingerprint === 'string' && previous.fingerprint === metadata.fingerprint && previous.argv?.join('\0') === metadata.argv.join('\0') && previous.cwd === metadata.cwd && previous.environmentFingerprint === metadata.environmentFingerprint && artifactIsValid(previous, storagePath)
}

function writeOutputArtifact(storagePath, index, output, errorOutput = '') {
  if (!storagePath) return undefined
  const directory = dirname(storagePath)
  mkdirSync(directory, { recursive: true })
  const artifactName = `verification-output-${index}.log`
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

function artifactIsValid(record, storagePath) {
  if (!storagePath || typeof record?.outputArtifact !== 'string' || typeof record.outputHash !== 'string') return false
  const directory = resolve(dirname(storagePath))
  const artifactPath = resolve(directory, record.outputArtifact)
  if (artifactPath !== directory && !artifactPath.startsWith(`${directory}/`)) return false
  try {
    if (!existsSync(artifactPath) || lstatSync(artifactPath).isSymbolicLink()) return false
    if (statSync(artifactPath).size > maxOutputBytes || record.outputBytes > maxOutputBytes) return false
    const content = readFileSync(artifactPath)
    return content.byteLength === record.outputBytes && hash(content) === record.outputHash
  } catch { return false }
}

function persistProgress(storagePath, checkpoint) {
  if (!storagePath) return
  const temporaryPath = `${storagePath}.tmp-${process.pid}`
  mkdirSync(dirname(storagePath), { recursive: true })
  writeFileSync(temporaryPath, `${JSON.stringify(checkpoint, null, 2)}\n`)
  renameSync(temporaryPath, storagePath)
}

function hash(value) { return createHash('sha256').update(value).digest('hex') }

export function verificationCommands() {
  return [
    { command: 'npm', args: ['run', 'lint:changed'], cwd: '.', scope: 'all' },
    { command: 'node', args: ['--test', ...rootContractTestFiles], cwd: '.', scope: 'all' },
    { command: 'node', args: ['scripts/run-unit-tests.mjs'], cwd: '.' },
    { command: 'npm', args: ['--prefix', 'builder', 'run', 'type-check'], cwd: '.', scope: 'builder' },
    { command: 'npm', args: ['run', 'type-check:e2e'], cwd: '.', scope: 'paid-harness' },
    { command: 'npm', args: ['--prefix', 'builder', 'run', 'build'], cwd: '.', scope: 'builder' },
    { command: 'composer', args: ['--working-dir=demo', 'test'], cwd: '.', scope: 'demo' },
    { command: 'node', args: ['scripts/verification-checkpoint.mjs', 'browser'], cwd: '.', env: { COMPOSE_E2E: '1' }, scope: 'browser', resumeReusable: false },
  ]
}

export function browserCommands() {
  const env = { COMPOSE_E2E: '1' }
  return [
    { command: 'npx', args: ['playwright', 'test', 'e2e/ftb-007-bridge.spec.ts', 'e2e/ftb-182-unique-element-id.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { command: 'npx', args: ['playwright', 'test', 'e2e/demo-showcase.spec.ts', '--grep', 'tables showcase', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { command: 'npx', args: ['playwright', 'test', 'e2e/theme-foundations.spec.ts', '--grep', 'changes native Products, Orders, and Inventory table density immediately without requests', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { command: 'npx', args: ['playwright', 'test', 'e2e/foundation-density-regression.spec.ts', 'e2e/ftb-012-density-mcp.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
    { command: 'npx', args: ['playwright', 'test', 'e2e/ftb-055-topbar-mcp.spec.ts', 'e2e/ftb-183-pair-approval-diagnostics.spec.ts', 'e2e/pairing-copy-countdown.spec.ts', 'e2e/relay-binding-status.spec.ts', 'e2e/relay-menu-persistence.spec.ts', 'e2e/actual-ai-harness-preflight.spec.ts', '--reporter=line'], cwd: '.', env, resumeReusable: false },
  ]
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

function gitContent(cwd, base, path) {
  try { return execFileSync('git', ['show', `${base}:${path}`], { cwd, stdio: ['ignore', 'pipe', 'ignore'] }) } catch { return Buffer.from('<absent>') }
}

export function defaultStoragePath(cwd = repositoryRoot) {
  const gitPath = execFileSync('git', ['rev-parse', '--git-path', checkpointFilename], { cwd, encoding: 'utf8' }).trim()
  return resolve(cwd, gitPath)
}

export function compactSummary(evidence, storagePath) {
  return {
    status: evidence.completed ? 'passed' : evidence.stale ? 'stale' : 'failed',
    count: evidence.commands.length,
    skipped: evidence.skipped.length,
    artifactPath: storagePath,
  }
}

function gitNames(args, cwd = repositoryRoot) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).split('\n').filter(Boolean)
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const mode = process.argv[2] ?? 'run'
  if (mode === 'identity') {
    const existing = readCheckpoint(defaultStoragePath())
    const base = existing?.base ?? gitNames(['rev-parse', 'HEAD'], repositoryRoot)[0]
    console.log(JSON.stringify({ base, patchIdentity: computeWorkingIdentity({ cwd: repositoryRoot, base }) }, null, 2))
  } else if (mode === 'check') {
    const result = checkCheckpoint({ commands: verificationCommands() })
    console.log(JSON.stringify(result, null, 2))
    process.exitCode = result.ok ? 0 : 2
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
