import { createHash, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { basename, dirname, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { checkPlanDrift } from './handoff-preflight.mjs'
import { computeWorkingIdentity, deriveScopedPlan, readCriteriaFile, verificationPlan } from './verification-checkpoint.mjs'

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
    else if (argument === '--handoff') options.mode = 'handoff'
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
  const ok = checkpoint.patchIdentity === currentIdentity
    && checkpoint.endIdentity === currentIdentity
    && checkpoint.completed === true
    && checkpoint.success === true
    && checkpoint.stale === false
    && checkpoint.commands.length === plan.commands.length
    && checkpoint.commands.every(({ exit }) => exit === 0)
  return { ok, complete: ok, base: checkpoint.base, patchIdentity: checkpoint.patchIdentity, currentIdentity, stage: options.stage, criteriaFile: options.criteriaFile }
}

function recordCheck(entry, sessionID) {
  const started = process.hrtime.bigint()
  const result = spawnSync(process.execPath, [recordExecutionPath, '--repo', process.cwd(), '--session', sessionID, '--invocation', entry.id, '--check-id', entry.id, '--', entry.command, ...entry.args], { cwd: process.cwd(), env: { ...process.env, ...entry.env }, stdio: 'inherit' })
  const recordPath = resolve(process.cwd(), '.git', 'opencode-execution', sessionID, `${entry.id}.json`)
  if (!existsSync(recordPath)) throw new Error(`record-execution did not create ${recordPath}`)
  const record = readJson(recordPath)
  return { recordPath, record, exit: result.status ?? (result.signal ? 1 : 2), durationMs: Number(process.hrtime.bigint() - started) / 1e6 }
}

function checkerFor({ options, plan, currentStateArgv, supplemental }) {
  const requiredChecks = plan.commands.map((entry) => ({
    id: entry.id,
    argv: [entry.command, ...entry.args],
    cwd: entry.cwd,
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

function runScoped(options) {
  const document = readJson(options.criteriaFile)
  const plan = deriveScopedPlan({ criteria: document.criteria })
  const base = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: process.cwd(), encoding: 'utf8' }).stdout.trim()
  if (!base) throw new Error('unable to resolve git base revision')
  const patchIdentity = computeWorkingIdentity({ cwd: process.cwd(), base })
  const sessionID = `ftb-scoped-${randomUUID()}`
  const records = plan.commands.map((entry) => recordCheck(entry, sessionID))
  const endIdentity = computeWorkingIdentity({ cwd: process.cwd(), base })
  const success = records.every(({ record }) => record.exit === 0) && patchIdentity === endIdentity
  const checkpoint = {
    repo: process.cwd(), sessionID, base, patchIdentity, endIdentity, stale: patchIdentity !== endIdentity,
    completed: success, success, commands: records.map(({ record }, index) => ({ ...record, id: plan.commands[index].id })), expectedCommandCount: records.length,
  }
  const currentStateArgv = [process.execPath, modulePath, '--check', '--stage', options.stage, '--criteria-file', options.criteriaFile, '--checkpoint', options.checkpoint]
  const supplemental = supplementalEvidence(document, process.cwd())
  const checker = checkerFor({ options, plan, currentStateArgv, supplemental })
  const drift = checkPlanDrift({ checker, stage: options.stage, projectRoot: process.cwd(), plan: { ...verificationPlan(), checks: plan.commands.map((entry) => ({ id: entry.id, argv: [entry.command, ...entry.args], cwd: entry.cwd })) } })
  if (drift.length > 0) throw new Error(`generated scoped checker drift: ${drift.map(({ message }) => message).join('; ')}`)
  writeFileSync(options.checkpoint, `${JSON.stringify(checkpoint, null, 2)}\n`)
  writeFileSync(options.checker, `${JSON.stringify(checker, null, 2)}\n`)
  writeFileSync(options.manifest, `${JSON.stringify({ version: 1, stage: options.stage, criteriaFile: options.criteriaFile, checkpoint: options.checkpoint, checker: options.checker, checkerHash: sha256(readFileSync(options.checker)), checkpointHash: sha256(readFileSync(options.checkpoint)), records: records.map(({ recordPath }) => recordPath), criteria: plan.criteria, supportedCheckIds: plan.commands.map(({ id }) => id), inputHash: sha256(readFileSync(options.criteriaFile)) }, null, 2)}\n`)
  console.log(JSON.stringify({ status: success ? 'passed' : 'failed', stage: options.stage, criteriaFile: options.criteriaFile, checkpoint: options.checkpoint, checker: options.checker, manifest: options.manifest, records: records.map(({ recordPath }) => recordPath), checks: records.map(({ record, recordPath, durationMs }, index) => ({ id: plan.commands[index].id, status: record.exit === 0 ? 'passed' : 'failed', durationMs, artifact: recordPath })), supportedCheckIds: plan.commands.map(({ id }) => id), criteria: plan.criteria }, null, 2))
  return success ? 0 : 1
}

function assertManifestIntegrity(options, manifest, plan) {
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
  const checkpoint = readJson(options.checkpoint)
  const result = currentState(options, plan, checkpoint)
  console.log(JSON.stringify(result))
  return result.ok ? 0 : 2
}

function runHandoff(options) {
  const manifest = readJson(options.manifest)
  const plan = readCriteriaFile(options.criteriaFile)
  const { checker } = assertManifestIntegrity(options, manifest, plan)
  const result = spawnSync(process.execPath, [sharedVerifierPath, '--checkpoint', manifest.checkpoint, '--checker', manifest.checker, '--stage', options.stage, ...manifest.records.flatMap((record) => ['--execution-record', record])], { cwd: process.cwd(), stdio: 'inherit' })
  return result.status ?? 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = parseOptions()
    process.exitCode = options.mode === 'check' ? runCheck(options) : options.mode === 'handoff' ? runHandoff(options) : runScoped(options)
  } catch (error) {
    console.error(`verify:scoped: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 2
  }
}
