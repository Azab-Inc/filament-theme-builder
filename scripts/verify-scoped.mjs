import { createHash, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, writeFileSync, mkdirSync, openSync, closeSync, readSync, fstatSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { basename, dirname, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { checkPlanDrift } from './handoff-preflight.mjs'
import { atomicJson, progressPath } from './verification-progress.mjs'
import { openScope, validateScope } from './verification-scope.mjs'
import { canResumeBrowser, metadataDelta, runSequence, runtimeIdentity, validateTargetEvidence } from './scoped-recovery.mjs'
import { checkEnvironment, checkInputs, deadline, deadlines, inventoryDigest } from './verification-policy.mjs'
import { commandMetadata, computeWorkingIdentity, deriveScopedPlan, readCriteriaFile, verificationPlan, reuseDecision } from './verification-checkpoint.mjs'

const modulePath = fileURLToPath(import.meta.url)
const recordExecutionPath = resolve(process.env.HOME ?? '', '.config/opencode/bin/record-execution.mjs')
const sharedVerifierPath = process.env.FTB_VERIFY_HANDOFF || resolve(process.env.HOME ?? '', '.config/opencode/bin/verify-handoff.mjs')
const supportedStages = new Set(['A', 'B', 'C'])
const maxSupplementalBytes = 1_048_576

function parseOptions(argv = process.argv.slice(2)) {
  const options = { mode: 'run', stage: 'A', criteriaFile: undefined, checkpoint: undefined, checker: undefined, manifest: undefined }
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    const value = () => {
      if (index + 1 >= argv.length) throw new Error(`Missing value for ${argument}`)
      index += 1
      return argv[index]
    }
    if (argument === '--check') options.mode = 'check'
    else if (argument === '--resume') options.resume = true
    else if (argument === '--metadata-only') { options.resume = true; options.metadataOnly = true }
    else if (argument === '--continue-on-failure') options.keepGoing = true
    else if (argument === '--verbose') options.verbose = true
    else if (argument === '--handoff') options.mode = 'handoff'
    else if (argument === '--report') options.mode = 'report'
    else if (argument === '--plan-only') options.planOnly = true
    else if (argument === '--stage') options.stage = value()
    else if (argument === '--criteria-file') options.criteriaFile = resolve(process.cwd(), value())
    else if (argument === '--checkpoint') options.checkpoint = resolve(process.cwd(), value())
    else if (argument === '--checker') options.checker = resolve(process.cwd(), value())
    else if (argument === '--manifest') options.manifest = resolve(process.cwd(), value())
    else throw new Error(`Unknown argument: ${argument}`)
  }
  if (!supportedStages.has(options.stage)) throw new Error('stage must be A, B, or C')
  if (!options.criteriaFile) throw new Error('--criteria-file is required')
  const stem = basename(options.criteriaFile).replace(/\.json$/i, '')
  const directory = dirname(options.criteriaFile)
  options.checkpoint ??= resolve(directory, `${stem}.scoped-checkpoint.json`)
  options.checker ??= resolve(directory, `${stem}.scoped-checker.json`)
  options.manifest ??= resolve(directory, `${stem}.scoped-manifest.json`)
  return options
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function fileDescriptor(projectRoot, inputPath, { allowMissing = false } = {}) {
  if (typeof inputPath !== 'string' || inputPath.trim() === '' || inputPath.includes('\0')) throw new Error('supplemental evidence path is invalid')
  const absolute = resolve(projectRoot, inputPath)
  const relativePath = relative(projectRoot, absolute)
  if (relativePath === '..' || relativePath.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`)) throw new Error('supplemental evidence path escapes project')
  const fileStat = lstatSync(absolute)
  if (fileStat.isSymbolicLink() || !fileStat.isFile()) throw new Error('supplemental evidence path must be a regular file')
  if (fileStat.size > maxSupplementalBytes) throw new Error('supplemental evidence file is too large')
  return { path: relativePath, bytes: fileStat.size, sha256: sha256(readFileSync(absolute)) }
}

function supplementalEvidence(document, projectRoot) {
  const entries = document.supplementalEvidence ?? []
  if (!Array.isArray(entries)) throw new Error('supplementalEvidence must be an array')
  return entries.map((entry) => ({
    criterionId: entry.criterionId,
    disposition: 'evidenced',
    argv: entry.argv,
    cwd: entry.cwd ?? '.',
    exit: 0,
    artifact: fileDescriptor(projectRoot, entry.artifact?.path ?? entry.artifact),
    inputs: (entry.inputs ?? []).map((input) => fileDescriptor(projectRoot, input?.path ?? input)),
  }))
}

function currentState(options, plan, checkpoint) {
  const currentIdentity = computeWorkingIdentity({ cwd: process.cwd(), base: checkpoint.base })
  const ok = (!checkpoint.runtime || checkpoint.runtime === runtimeIdentity()) && checkpoint.patchIdentity === currentIdentity
    && checkpoint.endIdentity === currentIdentity
    && checkpoint.completed === true
    && checkpoint.success === true
    && checkpoint.stale === false
    && checkpoint.commands.length === plan.commands.length
    && checkpoint.commands.every(({ exit }) => exit === 0)
  return { ok, complete: ok, base: checkpoint.base, patchIdentity: checkpoint.patchIdentity, currentIdentity, stage: options.stage, criteriaFile: options.criteriaFile }
}

export function recorderArguments(entry, sessionID, invocation) {
  const timeoutMs = deadline(entry)
  return [recordExecutionPath, '--repo', process.cwd(), '--session', sessionID, '--invocation', invocation, '--check-id', entry.id, '--timeout-ms', String(timeoutMs), '--output-mode', 'full', '--', entry.command, ...entry.args]
}

function recordCheck(entry, sessionID, verbose, announce) {
  const started = process.hrtime.bigint()
  const dir = resolve('.git', 'opencode-execution', sessionID)
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const invocation = `${entry.id}-${randomUUID()}`
  const attempt = entry.id.startsWith('browser-') ? `${sessionID}/${invocation}` : undefined
  const log = resolve(dir, `${invocation}.log`)
  const fd = openSync(log, 'wx+', 0o600)
  let result
  let excerpt
  try {
    announce(log, attempt)
    result = spawnSync(process.execPath, recorderArguments(entry, sessionID, invocation), { cwd: process.cwd(), timeout: deadline(entry) + deadlines.supervisorGrace, env: { ...checkEnvironment(entry.env), ...(attempt ? { FTB_BROWSER_ATTEMPT: attempt } : {}), ...(entry.id === 'units' ? { FTB_TIMING_ID: sessionID } : {}) }, stdio: ['ignore', fd, fd] })
    const bytes = fstatSync(fd).size
    excerpt = Buffer.alloc(Math.min(bytes, 4096))
    readSync(fd, excerpt, 0, excerpt.length, bytes - excerpt.length)
  } finally { closeSync(fd) }
  if (verbose) console.log(readFileSync(log, 'utf8'))
  else if (result.status !== 0) console.error(excerpt.toString())
  const recordPath = resolve(dir, `${invocation}.json`)
  if (!existsSync(recordPath)) throw new Error(`record-execution did not create ${recordPath}`)
  const record = readJson(recordPath)
  return { recordPath, record, log, ...(attempt ? { artifacts: `test-results/scoped/${attempt}` } : {}), exit: result.status ?? 1, durationMs: Number(process.hrtime.bigint() - started) / 1e6 }
}

// The shared recorder binds ALL Git-visible files, including documentation.
// A scope fingerprint alone cannot establish that the handoff will accept a record.
export function recorderFiles(root = process.cwd()) {
  const listed = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (listed.status !== 0) throw new Error('Cannot inventory scoped verification inputs')
  const files = Object.create(null)
  for (const name of listed.stdout.split('\0').filter(Boolean)) {
    const path = resolve(root, name)
    if (!existsSync(path)) continue
    if (!lstatSync(path).isFile()) throw new Error(`Not a regular verification input: ${name}`)
    files[name] = sha256(readFileSync(path))
  }
  return files
}

function previousChecks(options, base, inputHash) {
  if (!options.resume || !existsSync(options.manifest)) return []
  try {
    const manifest = readJson(options.manifest)
    if (manifest.stage !== options.stage || (options.metadataOnly && manifest.inputHash !== inputHash) || manifest.criteriaFile !== options.criteriaFile ||
      manifest.checkpoint !== options.checkpoint || manifest.checker !== options.checker ||
      manifest.checkpointHash !== sha256(readFileSync(options.checkpoint)) || manifest.checkerHash !== sha256(readFileSync(options.checker))) return []
    const checkpoint = readJson(options.checkpoint)
    if (checkpoint.base !== base || checkpoint.repo !== process.cwd() || checkpoint.stale !== false ||
      checkpoint.patchIdentity !== checkpoint.endIdentity || checkpoint.planHash !== verificationPlan().hash) return []
    if (!Array.isArray(checkpoint.reuse) || !/^ftb-scoped-[a-f0-9-]{36}$/.test(checkpoint.sessionID)) return []
    return checkpoint.reuse.filter((saved) => saved.sessionID === checkpoint.sessionID)
  } catch { return [] }
}

export function reusableRecord(saved, metadata, entry, root = process.cwd(), files = recorderFiles(root)) {
  if (!saved?.completed || !/^ftb-scoped-[a-f0-9-]{36}$/.test(saved.sessionID)) return null
  const dir = resolve(root, '.git', 'opencode-execution', saved.sessionID)
  if (!new RegExp(`^${entry.id}-[a-f0-9-]{36}\\.json$`).test(saved.outputArtifact)) return null
  const recordPath = resolve(dir, saved.outputArtifact)
  try {
    if (saved.id !== entry.id || !reuseDecision(saved, metadata, recordPath, entry).reusable) return null
    const record = readJson(recordPath)
    const recorded = record.before?.files
    const inputs = checkInputs(entry.id)
    if (!recorded || record.environment?.reusable === false || inventoryDigest(recorded, inputs) !== inventoryDigest(files, inputs)) return null
    if (record.after && inventoryDigest(record.after.files, inputs) !== inventoryDigest(recorded, inputs)) return null
    if (record.timeoutMs !== undefined && record.timeoutMs !== deadline(entry)) return null
    if (record.sessionID !== saved.sessionID || `${record.invocationID}.json` !== saved.outputArtifact || record.repo !== root || record.cwd !== resolve(root, entry.cwd)) return null
    const log = resolve(dir, `${record.invocationID}.log`)
    if (record.checkID !== entry.id || record.exit !== 0 || JSON.stringify(record.argv) !== JSON.stringify(metadata.argv) ||
      lstatSync(log).isSymbolicLink() || saved.logHash !== sha256(readFileSync(log))) return null
    return { record, recordPath, log, artifacts: saved.artifacts, exit: 0, durationMs: 0, reused: true }
  } catch { return null }
}

function checkerFor({ options, plan, currentStateArgv, supplemental }) {
  const requiredChecks = plan.commands.map((entry) => ({
    id: entry.id,
    argv: [entry.command, ...entry.args],
    cwd: entry.cwd,
    timeoutMs: deadline(entry),
    inputs: checkInputs(entry.id),
    assertionRefs: plan.criteria.filter(({ checks }) => checks.includes(entry.id)).flatMap(({ assertions }) => assertions),
  }))
  return {
    stage: options.stage,
    projectRoot: process.cwd(),
    requiredChecks,
    acceptanceCriteria: plan.criteria.map(({ id }) => id),
    criteria: plan.criteriaMap,
    criteriaManifest: plan.criteria.map(({ id, checks, assertions }) => ({ id, disposition: 'evidenced', checks, assertionRefs: assertions })),
    supplementalEvidence: supplemental,
    currentStateChecker: { argv: currentStateArgv, cwd: '.', timeoutMs: 300_000 },
    scopedCriteriaFile: options.criteriaFile,
    scopedPlanHash: verificationPlan().hash,
  }
}

function timingDigest(artifacts) {
  if (!/^test-results\/scoped\/ftb-scoped-[a-f0-9-]{36}\/browser-[a-z0-9-]+$/.test(artifacts ?? '')) return null
  try {
    const path=resolve(artifacts,'timing.json')
    if(!lstatSync(path).isFile()) return null
    const bytes=readFileSync(path)
    const {cases:rows}=JSON.parse(bytes)
    if(!Array.isArray(rows)||!rows.length||rows.some(row=>row.status!=='passed'))return null
    return sha256(bytes)
  } catch { return null }
}

function runScoped(options) {
  const document = readJson(options.criteriaFile)
  const plan = deriveScopedPlan({ criteria: document.criteria })
  if (options.planOnly) {
    console.log(JSON.stringify({stage:options.stage,checks:plan.commands.map(entry=>({id:entry.id,deadlineMs:deadline(entry)}))}))
    return 0
  }
  const base = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: process.cwd(), encoding: 'utf8' }).stdout.trim()
  if (!base) throw new Error('unable to resolve git base revision')
  const patchIdentity = computeWorkingIdentity({ cwd: process.cwd(), base })
  const inputHash = sha256(readFileSync(options.criteriaFile))
  const scope = openScope(options, plan, document)
  const prior = previousChecks(options, base, inputHash)
  const files = prior.length ? recorderFiles() : null
  const sessionID = prior[0]?.sessionID ?? `ftb-scoped-${randomUUID()}`
  const browser = plan.commands.some(entry => entry.id.startsWith('browser-'))
  const runtime = browser ? runtimeIdentity() : null
  if (options.metadataOnly) {
    if (!prior.length) throw new Error('Metadata refresh requires a matching completed plan')
    const priorState = readJson(options.checkpoint)
    if (!priorState.completed || !priorState.success || !metadataDelta(priorState.commands[0]?.before?.files, files, priorState.runtime, runtime)) throw new Error('Cannot prove tracker-only drift on an unchanged Compose runtime; use --resume')
    const trackers = spawnSync('npm', ['run','check:trackers'], { stdio: 'inherit', env: checkEnvironment() })
    if (trackers.status !== 0) throw new Error('Tracker validation failed')
  }
  const records = []
  const reuse = []
  const progress = progressPath(options.criteriaFile)
  const started = Date.now()
  const timing = resolve('.git', `${sessionID}-units.json`)
  function report(status, current = null, log = null, attempt) {
    const state = { status, started, updated: Date.now(), pid: process.pid, current, log, timing, completed: reuse.map(r => r.id), failed: records.filter(r => r.exit || r.record.exit).map(r => r.record.checkID), remaining: plan.commands.slice(records.length).map(c => c.id) }
    if (attempt) state.browserProgress = resolve('test-results/scoped', attempt, 'progress.json')
    state.unresolved = scope.history.unresolved
    atomicJson(progress, state)
    atomicJson(progressPath(), state)
  }
  const currentStateArgv = [process.execPath, modulePath, '--check', '--stage', options.stage, '--criteria-file', options.criteriaFile, '--checkpoint', options.checkpoint]
  const supplemental = supplementalEvidence(document, process.cwd())
  const checker = checkerFor({ options, plan, currentStateArgv, supplemental })
  const drift = checkPlanDrift({ checker, stage: options.stage, projectRoot: process.cwd(), plan: { ...verificationPlan(), checks: plan.commands.map((entry) => ({ id: entry.id, argv: [entry.command, ...entry.args], cwd: entry.cwd })) } })
  if (drift.length > 0) throw new Error(`generated scoped checker drift: ${drift.map(({ message }) => message).join('; ')}`)
  const planHash = verificationPlan().hash
  function persist(endIdentity, success = false, outcome) {
    const scopeHash = scope.persist(outcome)
    const checkpoint = { repo: process.cwd(), sessionID, base, patchIdentity, endIdentity, stale: patchIdentity !== endIdentity, reuse, planHash, completed: success, success, commands: records.map(({ record }, index) => ({ ...record, id: plan.commands[index].id })), expectedCommandCount: plan.commands.length }
    checkpoint.runtime = runtime
    checkpoint.artifacts = records.flatMap(({ artifacts, record }) => artifacts ? [{ id: record.checkID, path: artifacts }] : [])
    atomicJson(options.checker, checker)
    atomicJson(options.checkpoint, checkpoint)
    atomicJson(options.manifest, { version: 1, scopeHash, unresolved: scope.history.unresolved, artifacts: checkpoint.artifacts, stage: options.stage, criteriaFile: options.criteriaFile, checkpoint: options.checkpoint, checker: options.checker, checkerHash: sha256(readFileSync(options.checker)), checkpointHash: sha256(readFileSync(options.checkpoint)), records: records.map(({ recordPath }) => recordPath), criteria: plan.criteria, supportedCheckIds: plan.commands.map(({ id }) => id), inputHash })
  }
  report('running')
  const failed = runSequence(plan.commands, options.keepGoing, entry => {
    const metadata = commandMetadata(entry, patchIdentity, { base, environment: checkEnvironment(entry.env) })
    const saved = prior.find(({ id }) => id === entry.id)
    const replay = canResumeBrowser(saved,options.resume,runtime,timingDigest(saved?.artifacts))
    const policy = (options.metadataOnly && entry.id.startsWith('browser-')) || replay ? { ...entry, resumeReusable: true } : entry
    const previous = reusableRecord(saved, metadata, policy, process.cwd(), files)
    if (options.metadataOnly && entry.id.startsWith('browser-') && !previous) throw new Error(`Missing or invalid browser evidence: ${entry.id}; use --resume`)
    const result = previous ?? recordCheck(entry, sessionID, options.verbose, (log, attempt) => {
      report('running', entry.id, log, attempt)
      console.log(`[${records.length + 1}/${plan.commands.length}] ${entry.id} started (limit ${deadline(entry) / 1000}s)`)
    })
    records.push(result)
    const passed = result.exit === 0 && result.record.exit === 0
    if (!passed) { console.error(`${entry.id}: ${result.record.result} ${relative(process.cwd(), result.log)}`); persist(patchIdentity, false, { ...result.record, exit: result.exit || result.record.exit }); report('running'); return false }
    const bytes = readFileSync(result.recordPath)
    reuse.push({ ...metadata, artifacts: result.artifacts, sessionID: result.reused ? saved.sessionID : sessionID, completed: true, exit: 0,
      ...(result.artifacts ? {runtimeIdentity:runtime,timingHash:timingDigest(result.artifacts)} : {}),
      outputArtifact: basename(result.recordPath), outputHash: sha256(bytes), outputBytes: bytes.length, logHash: sha256(readFileSync(result.log)) })
    persist(patchIdentity, false, result.record)
    report('running')
    console.log(`${entry.id}: ${result.reused ? 'reused' : 'passed'} ${Math.round(result.durationMs)}ms ${relative(process.cwd(), result.log)}`)
    return true
  })
  const endIdentity = computeWorkingIdentity({ cwd: process.cwd(), base })
  const success = !scope.history.unresolved.length && (!runtime || runtime === runtimeIdentity()) && reuse.length === plan.commands.length && patchIdentity === endIdentity && inputHash === sha256(readFileSync(options.criteriaFile))
  if (scope.history.unresolved.length) console.error('Unresolved failures:', scope.history.unresolved.join(', '))
  persist(endIdentity, success)
  report(success ? 'passed' : 'failed')
  console.log(JSON.stringify({ status: success ? 'passed' : 'failed', stage: options.stage, passed: reuse.length, failed: failed.map(entry => entry.id), skipped: plan.commands.slice(records.length).map(({ id }) => id), manifest: options.manifest }))
  return success ? 0 : 1
}

function assertManifestIntegrity(options, manifest, plan) {
  validateScope(options, manifest, plan)
  if (manifest.stage !== options.stage || manifest.criteriaFile !== options.criteriaFile) throw new Error('scoped manifest identity does not match requested handoff')
  if (manifest.inputHash !== sha256(readFileSync(options.criteriaFile))) throw new Error('scoped criteria file changed after recording')
  const checker = readJson(manifest.checker)
  const checkpoint = readJson(manifest.checkpoint)
  if (checker.stage !== options.stage || checker.projectRoot !== process.cwd()) throw new Error('generated scoped checker identity is invalid')
  if (manifest.checkerHash !== sha256(readFileSync(manifest.checker)) || manifest.checkpointHash !== sha256(readFileSync(manifest.checkpoint))) throw new Error('generated scoped evidence was tampered with')
  const expectedCurrentState = [process.execPath, modulePath, '--check', '--stage', options.stage, '--criteria-file', options.criteriaFile, '--checkpoint', manifest.checkpoint]
  const expectedChecker = checkerFor({ options, plan, currentStateArgv: expectedCurrentState, supplemental: supplementalEvidence(readJson(options.criteriaFile), process.cwd()) })
  if (JSON.stringify(checker) !== JSON.stringify(expectedChecker)) throw new Error('generated scoped checker does not match criteria or canonical plan')
  if (!Array.isArray(manifest.records) || manifest.records.length !== plan.commands.length) throw new Error('scoped execution record count is invalid')
  if (!Array.isArray(checkpoint.commands) || checkpoint.commands.length !== plan.commands.length) throw new Error('scoped checkpoint command count is invalid')
  for (const [index, entry] of plan.commands.entries()) {
    const record = readJson(manifest.records[index])
    const expectedArgv = [entry.command, ...entry.args]
    if (record.checkID !== entry.id || JSON.stringify(record.argv) !== JSON.stringify(expectedArgv) || record.exit !== 0) throw new Error(`scoped execution record is invalid: ${entry.id}`)
  }
  return { checker, checkpoint }
}

function runCheck(options) {
  const plan = readCriteriaFile(options.criteriaFile)
  validateScope(options, readJson(options.manifest), plan)
  const checkpoint = readJson(options.checkpoint)
  const result = currentState(options, plan, checkpoint)
  console.log(JSON.stringify(result))
  return result.ok ? 0 : 2
}

function runHandoff(options) {
  const manifest = readJson(options.manifest)
  const plan = readCriteriaFile(options.criteriaFile)
  const { checker, checkpoint } = assertManifestIntegrity(options, manifest, plan)
  if (plan.commands.some(entry => entry.id === 'browser-coverage-manifest') && options.stage === 'C') {
    const coverage = readJson(resolve('builder/src/registry/coverage-checkpoint.json'))
    const cases = manifest.artifacts.flatMap(({id,path}) => {
      const saved=checkpoint.reuse.find(entry=>entry.id===id)
      if(!saved?.timingHash||saved.artifacts!==path||saved.timingHash!==timingDigest(path))throw new Error(`Unbound runtime evidence: ${id}`)
      return readJson(resolve(path,'timing.json')).cases
    })
    validateTargetEvidence(coverage,cases)
    for (const [id,proof] of Object.entries({...coverage.supported,...coverage.aliases})) {
      for (const title of [proof.assertion,...(proof.requiredAssertions ?? [])]) {
        const observed = cases.filter(row => row.file === basename(proof.spec) && row.title === title)
        if (observed.length !== 1 || observed[0].status !== 'passed') throw new Error(`Missing independent runtime evidence for ${id}: ${title}`)
      }
    }
  }
  if (options.mode === 'report') {
    const verified = spawnSync(process.execPath,[sharedVerifierPath,'--checkpoint',manifest.checkpoint,'--checker',manifest.checker,'--stage',options.stage,...manifest.records.flatMap(record=>['--execution-record',record])],{cwd:process.cwd(),env:checkEnvironment(),encoding:'utf8',timeout:300000})
    if (verified.status !== 0) throw new Error('Shared verifier rejected execution evidence')
    if (!currentState(options,plan,checkpoint).ok || manifest.unresolved.length) throw new Error('Cannot report stale or incomplete evidence')
    const lines = ['| Check | Result | Execution record |','| --- | --- | --- |']
    for (const path of manifest.records) {
      const record = readJson(path)
      if (record.result !== 'passed' || record.exit !== 0 || record.sessionID !== checkpoint.sessionID) throw new Error('Unconfirmed execution')
      lines.push(`| ${record.checkID} | passed | ${basename(path)} |`)
    }
    console.log(lines.join('\n'))
    return 0
  }
  const result = spawnSync(process.execPath, [sharedVerifierPath, '--checkpoint', manifest.checkpoint, '--checker', manifest.checker, '--stage', options.stage, ...manifest.records.flatMap((record) => ['--execution-record', record])], { cwd: process.cwd(), env: checkEnvironment(), stdio: 'inherit' })
  return result.status ?? 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = parseOptions()
    process.exitCode = options.mode === 'check' ? runCheck(options) : ['report','handoff'].includes(options.mode) ? runHandoff(options) : runScoped(options)
  } catch (error) {
    console.error(`verify:scoped: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 2
  }
}
