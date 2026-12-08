import { createHash } from 'node:crypto'
import { closeSync, fstatSync, lstatSync, openSync, readFileSync, readSync, realpathSync, statSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { artifactEvidence, verificationPlan } from './verification-checkpoint.mjs'

const dispositions = new Set(['evidenced', 'not_applicable'])
const hashPattern = /^[a-f0-9]{64}$/
export const supplementalArtifactLimitBytes = 1_048_576

function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

function resolveInsideRoot(projectRoot, path) {
  if (typeof projectRoot !== 'string' || projectRoot.trim() === '') return { ok: false, reason: 'root_missing' }
  if (typeof path !== 'string' || path.trim() === '' || path.includes('\0')) return { ok: false, reason: 'missing_path' }
  let root
  try { root = realpathSync(projectRoot) } catch { return { ok: false, reason: 'root_unreadable' } }
  const absolute = resolve(root, path)
  const rel = relative(root, absolute)
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return { ok: false, reason: 'path_escape' }
  let current = root
  for (const segment of rel.split(sep).filter(Boolean)) {
    current = resolve(current, segment)
    try {
      if (lstatSync(current).isSymbolicLink()) return { ok: false, reason: 'symlink' }
    } catch (error) {
      if (error?.code === 'ENOENT') break
      return { ok: false, reason: 'unreadable' }
    }
  }
  try {
    const real = realpathSync(absolute)
    if (real !== root && !real.startsWith(`${root}${sep}`)) return { ok: false, reason: 'path_escape' }
    return { ok: true, absolute: real, root }
  } catch (error) {
    if (error?.code === 'ENOENT') return { ok: true, absolute, root }
    return { ok: false, reason: 'unreadable' }
  }
}

function directoryInsideRoot(projectRoot, path) {
  const resolved = resolveInsideRoot(projectRoot, path)
  if (!resolved.ok) return false
  try { return statSync(resolved.absolute).isDirectory() } catch { return false }
}

function readBoundedFile(projectRoot, path, { bytes, sha256: expectedHash, limit = Number.POSITIVE_INFINITY } = {}) {
  const resolved = resolveInsideRoot(projectRoot, path)
  if (!resolved.ok) return resolved
  if (bytes !== undefined && (!Number.isInteger(bytes) || bytes < 0 || bytes > limit)) return { ok: false, reason: 'byte_mismatch' }
  let descriptor
  try {
    descriptor = openSync(resolved.absolute, 'r')
    const stat = fstatSync(descriptor)
    if (!stat.isFile()) return { ok: false, reason: 'not_file' }
    if (stat.size > limit) return { ok: false, reason: 'too_large' }
    if (typeof bytes === 'number' && (!Number.isInteger(bytes) || bytes < 0 || bytes > limit)) return { ok: false, reason: 'byte_mismatch' }
    const buffer = Buffer.alloc(Math.min(stat.size, limit + 1))
    let offset = 0
    while (offset < buffer.length) {
      const read = readSync(descriptor, buffer, offset, buffer.length - offset, null)
      if (read === 0) break
      offset += read
    }
    if (offset > limit) return { ok: false, reason: 'too_large' }
    if (offset !== stat.size) return { ok: false, reason: 'unreadable' }
    if (typeof bytes === 'number' && offset !== bytes) return { ok: false, reason: 'byte_mismatch' }
    if (typeof expectedHash !== 'string' || !hashPattern.test(expectedHash)) return { ok: false, reason: 'invalid_hash' }
    return sha256(buffer.subarray(0, offset)) === expectedHash ? { ok: true, reason: 'valid' } : { ok: false, reason: 'hash_mismatch' }
  } catch {
    return { ok: false, reason: 'unreadable' }
  } finally {
    if (descriptor !== undefined) closeSync(descriptor)
  }
}

function safeToken(value) {
  return typeof value === 'string' ? value.replace(/[^a-zA-Z0-9_-]/g, '?').slice(0, 80) : '<invalid>'
}

function issue(code, message, checkId) {
  return { code, message, ...(checkId === undefined ? {} : { checkId }) }
}

function sameArgv(left, right) {
  return Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((part, index) => part === right[index])
}

function sameMembers(left, right) {
  return Array.isArray(left) && Array.isArray(right) && left.length === right.length && [...left].sort().every((value, index) => value === [...right].sort()[index])
}

function sameCwd(projectRoot, left, right) {
  return typeof left === 'string' && typeof right === 'string' && resolve(projectRoot, left) === resolve(projectRoot, right)
}

export function checkPlanDrift({ checker, stage, plan = verificationPlan(), projectRoot = process.cwd() }) {
  const issues = []
  if (checker?.stage !== stage) issues.push(issue('stage_mismatch', `checker stage "${safeToken(checker?.stage)}" does not match requested stage "${safeToken(stage)}"`))
  const requiredChecks = checker?.requiredChecks
  if (!Array.isArray(requiredChecks) || requiredChecks.length === 0) {
    issues.push(issue('required_checks_missing', 'checker required checks are missing'))
    return issues
  }
  const canonical = new Map(plan.checks.map((check) => [check.id, check]))
  const seen = new Set()
  for (const required of requiredChecks) {
    const checkId = safeToken(required?.id)
    if (typeof required?.id !== 'string' || required.id.trim() === '') {
      issues.push(issue('check_id_missing', 'checker contains a required check without an ID'))
      continue
    }
    if (seen.has(required.id)) issues.push(issue('duplicate_check', `required check "${checkId}" is duplicated`, checkId))
    seen.add(required.id)
    const expected = canonical.get(required.id)
    if (!expected) {
      issues.push(issue('unknown_check', `required check "${checkId}" is not in the canonical verification plan`, checkId))
      continue
    }
    if (!sameArgv(required.argv, expected.argv)) issues.push(issue('argv_mismatch', `required check "${checkId}" argv differs from the canonical plan`, checkId))
    if (!sameCwd(projectRoot, required.cwd, expected.cwd)) issues.push(issue('cwd_mismatch', `required check "${checkId}" cwd differs from the canonical plan`, checkId))
  }
  return issues
}

function checkerCheckIds(checker) {
  return new Set((checker.requiredChecks ?? []).map(({ id }) => id).filter((id) => typeof id === 'string'))
}


function acceptanceInventory(checker) {
  const inventory = checker?.acceptanceCriteria
  if (!Array.isArray(inventory) || inventory.length === 0) return []
  return inventory
}

export function checkCriteriaManifest({ checker }) {
  const issues = []
  const requiredIds = checkerCheckIds(checker)
  const inventory = acceptanceInventory(checker)
  if (inventory.length === 0) {
    issues.push(issue('acceptance_criteria_missing', 'checker acceptanceCriteria inventory is missing'))
    return issues
  }
  const acceptanceIds = new Set()
  for (const id of inventory) {
    if (typeof id !== 'string' || id.trim() === '') issues.push(issue('acceptance_criterion_invalid', 'acceptanceCriteria contains an invalid ID'))
    else if (acceptanceIds.has(id)) issues.push(issue('acceptance_criterion_duplicate', `acceptance criterion "${safeToken(id)}" is duplicated`))
    else acceptanceIds.add(id)
  }
  const shared = checker?.criteria
  if (!shared || typeof shared !== 'object' || Array.isArray(shared) || Object.keys(shared).length === 0) {
    issues.push(issue('criteria_missing', 'checker shared criteria map is missing'))
  } else {
    for (const [criterion, checkIds] of Object.entries(shared)) {
      if (!acceptanceIds.has(criterion)) issues.push(issue('criteria_not_inventory', `shared criterion "${safeToken(criterion)}" is not in acceptanceCriteria`))
      if (!Array.isArray(checkIds) || checkIds.length === 0 || checkIds.some((id) => !requiredIds.has(id))) {
        issues.push(issue('criteria_invalid', `shared criterion "${safeToken(criterion)}" must reference nonempty required check IDs`))
      }
    }
  }
  const manifest = checker?.criteriaManifest
  if (!Array.isArray(manifest) || manifest.length === 0) {
    issues.push(issue('criteria_manifest_missing', 'checker criteria manifest is missing'))
    return issues
  }
  const supplementalCriterionIds = new Set((Array.isArray(checker.supplementalEvidence) ? checker.supplementalEvidence : []).map(({ criterionId }) => criterionId).filter((id) => typeof id === 'string'))
  const evidenced = new Set()
  const seen = new Set()
  for (const entry of manifest) {
    const criterion = safeToken(entry?.id)
    if (typeof entry?.id !== 'string' || entry.id.trim() === '') {
      issues.push(issue('criterion_id_missing', 'criteria manifest contains an entry without an ID'))
      continue
    }
    if (seen.has(entry.id)) issues.push(issue('criterion_duplicate', `criterion "${criterion}" is duplicated`))
    seen.add(entry.id)
    if (!acceptanceIds.has(entry.id)) issues.push(issue('criterion_unknown', `criterion "${criterion}" is not in acceptanceCriteria`))
    if (!dispositions.has(entry.disposition)) {
      issues.push(issue('criterion_disposition_invalid', `criterion "${criterion}" disposition must be evidenced or not_applicable`))
      continue
    }
    const sharedChecks = Object.hasOwn(shared ?? {}, entry.id) ? shared[entry.id] : undefined
    if (entry.disposition === 'not_applicable') {
      if (sharedChecks !== undefined) issues.push(issue('criterion_shared_mismatch', `criterion "${criterion}" is shared but marked not_applicable`))
      if (typeof entry.rationale !== 'string' || entry.rationale.trim() === '') {
        issues.push(issue('criterion_rationale_missing', `criterion "${criterion}" not_applicable rationale is required`))
      }
      continue
    }
    const checks = entry.checks
    if (!Array.isArray(checks)) {
      issues.push(issue('criterion_checks_invalid', `criterion "${criterion}" evidenced checks must be an array`))
    } else {
      for (const checkId of checks) {
        if (!requiredIds.has(checkId)) issues.push(issue('criterion_unknown_check', `criterion "${criterion}" references unknown required check "${safeToken(checkId)}"`))
        else evidenced.add(checkId)
      }
      if (sharedChecks !== undefined && !sameMembers(checks, sharedChecks)) {
        issues.push(issue('criterion_shared_mismatch', `criterion "${criterion}" checks must match the shared criteria map`))
      }
      if (sharedChecks === undefined && checks.length > 0) {
        issues.push(issue('criterion_shared_missing', `criterion "${criterion}" has checks but is absent from the shared criteria map`))
      }
    }
    if ((!Array.isArray(checks) || checks.length === 0) && !supplementalCriterionIds.has(entry.id)) {
      issues.push(issue('criterion_evidence_missing', `criterion "${criterion}" requires shared checks or supplemental evidence`))
    }
    if (!Array.isArray(entry.assertionRefs) || entry.assertionRefs.length === 0 || entry.assertionRefs.some((reference) => typeof reference !== 'string' || reference.trim() === '')) {
      issues.push(issue('criterion_assertion_refs_missing', `criterion "${criterion}" assertion references are required`))
    }
  }
  for (const requiredCriterionId of acceptanceIds) {
    if (!seen.has(requiredCriterionId)) issues.push(issue('criterion_missing', `required criterion "${safeToken(requiredCriterionId)}" is omitted`, safeToken(requiredCriterionId)))
  }
  for (const requiredId of requiredIds) {
    if (!evidenced.has(requiredId)) issues.push(issue('criterion_uncovered', `required check "${safeToken(requiredId)}" has no evidenced criterion`, safeToken(requiredId)))
  }
  return issues
}

export function checkSupplementalEvidence({ checker, projectRoot = process.cwd() }) {
  const issues = []
  const records = checker?.supplementalEvidence ?? []
  if (!Array.isArray(records)) return [issue('supplemental_invalid', 'supplemental evidence must be an array')]
  if (records.length === 0) return issues
  const acceptanceCriteria = acceptanceInventory(checker)
  if (acceptanceCriteria.length === 0) return [issue('acceptance_criteria_missing', 'checker acceptanceCriteria inventory is missing')]
  const acceptanceIds = new Set(acceptanceCriteria.filter((id) => typeof id === 'string'))
  const manifest = Array.isArray(checker?.criteriaManifest) ? checker.criteriaManifest : []
  const manifestById = new Map(manifest.filter(({ id }) => typeof id === 'string').map((entry) => [entry.id, entry]))
  const seen = new Set()
  for (const record of records) {
    const criterion = safeToken(record?.criterionId)
    if (typeof record?.criterionId !== 'string' || !acceptanceIds.has(record.criterionId)) {
      issues.push(issue('supplemental_criterion_unknown', `supplemental evidence references unknown acceptance criterion "${criterion}"`))
      continue
    }
    if (seen.has(record.criterionId)) issues.push(issue('supplemental_duplicate', `supplemental evidence for criterion "${criterion}" is duplicated`))
    seen.add(record.criterionId)
    const manifestEntry = manifestById.get(record.criterionId)
    if (!manifestEntry) issues.push(issue('supplemental_manifest_missing', `criterion "${criterion}" has supplemental evidence but no criteria manifest entry`))
    if (record.disposition !== 'evidenced' || manifestEntry?.disposition !== 'evidenced') {
      issues.push(issue('supplemental_disposition_mismatch', `criterion "${criterion}" supplemental evidence must match an evidenced disposition`))
    }
    if (!Array.isArray(record.argv) || record.argv.length === 0 || record.argv.some((part) => typeof part !== 'string' || part.trim() === '' || part.includes('\0'))) {
      issues.push(issue('supplemental_argv_invalid', `criterion "${criterion}" supplemental observed argv is required`))
    }
    if (typeof record.cwd !== 'string' || !directoryInsideRoot(projectRoot, record.cwd)) {
      issues.push(issue('supplemental_cwd_invalid', `criterion "${criterion}" supplemental observed cwd is invalid`))
    }
    if (!Number.isInteger(record.exit) || record.exit !== 0) {
      issues.push(issue('supplemental_failed', `criterion "${criterion}" supplemental run did not exit 0`))
    }
    const artifact = record.artifact
    const artifactResult = !Number.isInteger(artifact?.bytes) || artifact.bytes < 0 || artifact.bytes > supplementalArtifactLimitBytes
      ? { ok: false, reason: 'bytes_invalid' }
      : readBoundedFile(projectRoot, artifact?.path, { bytes: artifact.bytes, sha256: artifact?.sha256, limit: supplementalArtifactLimitBytes })
    if (!artifactResult.ok) issues.push(issue('supplemental_artifact_tampered', `criterion "${criterion}" supplemental artifact is missing, stale, or tampered`))
    if (!Array.isArray(record.inputs) || record.inputs.length === 0) {
      issues.push(issue('supplemental_inputs_missing', `criterion "${criterion}" supplemental input hashes are required`))
    } else {
      for (const input of record.inputs) {
        const inputResult = readBoundedFile(projectRoot, input?.path, { bytes: input?.bytes, sha256: input?.sha256, limit: supplementalArtifactLimitBytes })
        if (!inputResult.ok) issues.push(issue('supplemental_input_stale', `criterion "${criterion}" supplemental input is missing or stale`))
      }
    }
  }
  for (const [criterionId, entry] of manifestById) {
    if (entry.disposition === 'not_applicable' && seen.has(criterionId)) issues.push(issue('supplemental_disposition_mismatch', `criterion "${safeToken(criterionId)}" is not_applicable and cannot have supplemental evidence`))
  }
  return issues
}

function artifactMessage(checkId, artifact) {
  if (artifact.reason === 'missing') return `check "${checkId}" artifact is missing`
  if (artifact.reason === 'hash_mismatch' || artifact.reason === 'byte_mismatch') return `check "${checkId}" artifact hash does not match`
  return `check "${checkId}" artifact is missing or invalid`
}

export function checkEvidence({ checkpoint, checker, storagePath, projectRoot = process.cwd() }) {
  const issues = []
  if (!checkpoint || typeof checkpoint !== 'object') return [issue('checkpoint_missing', 'checkpoint evidence is missing')]
  if (checkpoint.completed !== true || checkpoint.success !== true) issues.push(issue('checkpoint_incomplete', 'checkpoint evidence is incomplete or failed'))
  if (checkpoint.stale !== false) issues.push(issue('checkpoint_stale', 'checkpoint is stale or its freshness is missing'))
  if (checkpoint.endIdentity !== checkpoint.patchIdentity) issues.push(issue('checkpoint_identity_changed', 'checkpoint end identity differs from its recorded patch identity'))
  const records = checkpoint.commands
  if (!Array.isArray(records) || records.length === 0 || records.length !== checkpoint.expectedCommandCount) {
    issues.push(issue('checkpoint_commands_incomplete', 'checkpoint command evidence is missing or incomplete'))
  }
  const requiredChecks = checker?.requiredChecks
  if (!Array.isArray(requiredChecks) || requiredChecks.length === 0) return issues
  for (const required of requiredChecks) {
    const checkId = safeToken(required?.id)
    if (typeof required?.id !== 'string' || !Array.isArray(required.argv) || typeof required.cwd !== 'string') {
      issues.push(issue('check_definition_invalid', `required check "${checkId}" definition is invalid`, checkId))
      continue
    }
    const matches = (Array.isArray(records) ? records : []).filter((record) => sameArgv(record.argv, required.argv) && sameCwd(projectRoot, record.cwd, required.cwd))
    if (matches.length === 0) {
      issues.push(issue('check_missing', `check "${checkId}" evidence is missing`, checkId))
      continue
    }
    if (matches.length > 1) {
      issues.push(issue('check_duplicate', `check "${checkId}" evidence is duplicated`, checkId))
      continue
    }
    const record = matches[0]
    if (record.exit !== 0) issues.push(issue('check_failed', `check "${checkId}" failed with exit ${safeToken(String(record.exit))}`, checkId))
    if (typeof record.inputFingerprint !== 'string' || record.inputFingerprint.trim() === '') issues.push(issue('input_fingerprint_missing', `check "${checkId}" input fingerprint is missing`, checkId))
    else if (!hashPattern.test(record.inputFingerprint)) issues.push(issue('input_fingerprint_invalid', `check "${checkId}" input fingerprint is invalid`, checkId))
    if (typeof record.fingerprint !== 'string' || !hashPattern.test(record.fingerprint)) issues.push(issue('record_fingerprint_invalid', `check "${checkId}" record fingerprint is invalid`, checkId))
    const artifact = artifactEvidence(storagePath, record)
    if (!artifact.ok) issues.push(issue('artifact_invalid', artifactMessage(checkId, artifact), checkId))
  }
  return issues
}

export function preflightHandoff({ checkpointPath, checkerPath, stage, plan = verificationPlan(), projectRoot = process.cwd() }) {
  const issues = []
  let checker
  let checkpoint
  try {
    checker = JSON.parse(readFileSync(checkerPath, 'utf8'))
  } catch {
    issues.push(issue('checker_invalid_json', 'checker JSON is invalid'))
  }
  try {
    checkpoint = JSON.parse(readFileSync(checkpointPath, 'utf8'))
  } catch {
    issues.push(issue('checkpoint_invalid_json', 'checkpoint JSON is invalid'))
  }
  if (!checker || !checkpoint) return { ok: false, issues, planHash: plan.hash }
  const root = checker.projectRoot ?? projectRoot
  issues.push(
    ...checkPlanDrift({ checker, stage, plan, projectRoot: root }),
    ...checkCriteriaManifest({ checker }),
    ...checkSupplementalEvidence({ checker, projectRoot: root }),
    ...checkEvidence({ checkpoint, checker, storagePath: checkpointPath, projectRoot: root }),
  )
  return { ok: issues.length === 0, issues, planHash: plan.hash }
}

export function formatPreflightIssue(entry) {
  return entry.message
}
