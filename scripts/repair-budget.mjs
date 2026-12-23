import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync, openSync, closeSync, unlinkSync, statSync } from 'node:fs'
import { dirname } from 'node:path'

const MAX_UNSUCCESSFUL_ATTEMPTS = 2
const LOCK_TIMEOUT_MS = 2_000
const STALE_LOCK_MS = 5_000
const MAX_SCOPED_ATTEMPTS = 2
const MAX_SCOPED_FAILURES = 2
const MAX_ACCEPTANCE_ATTEMPTS = 2

export function repairDecision({ statePath, signature, evidence, decision = '' }) {
  const state = readState(statePath)
  if (state.corrupt) return { allowed: false, reason: 'repair_budget_corrupt' }
  if (decision) return { allowed: true, reason: 'explicit_decision' }
  const entry = state.entries[signature]
  if (!entry || entry.evidence !== evidence) return { allowed: true, reason: 'new_evidence' }
  if (entry.attempts >= MAX_UNSUCCESSFUL_ATTEMPTS) return { allowed: false, reason: 'repair_budget_exhausted' }
  return { allowed: true, reason: 'budget_available' }
}

export function recordRepairAttempt({ statePath, signature, evidence, outcome, decision = '' }) {
  return withStateLock(statePath, () => {
    const allowed = repairDecision({ statePath, signature, evidence, decision })
    if (!allowed.allowed) return allowed
    const state = readState(statePath)
    const previous = state.entries[signature]
    const attempts = previous?.evidence === evidence ? previous.attempts + 1 : 1
    state.entries[signature] = { evidence, attempts, lastOutcome: outcome }
    writeState(statePath, state)
    return { allowed: true, reason: 'recorded', attempts }
  })
}

export function reserveRepairAttempt({ statePath, signature, evidence, decision = '' }) {
  return withStateLock(statePath, () => {
    const allowed = repairDecision({ statePath, signature, evidence, decision })
    if (!allowed.allowed) return allowed
    const state = readState(statePath)
    const previous = state.entries[signature]
    const attempts = previous?.evidence === evidence ? previous.attempts + 1 : 1
    state.entries[signature] = { evidence, attempts, lastOutcome: 'reserved' }
    writeState(statePath, state)
    return { allowed: true, reason: decision ? 'explicit_decision' : 'reserved', attempts }
  })
}

export function resetRepairBudget({ statePath, signature, evidence }) {
  withStateLock(statePath, () => {
    const state = readState(statePath)
    if (state.corrupt) return undefined
    state.entries[signature] = { evidence, attempts: 0, lastOutcome: 'passed' }
    writeState(statePath, state)
    return undefined
  })
}

export function reserveScopedAttempt({ statePath, scope, failure = 'unclassified', decision = '' }) {
  return withStateLock(statePath, () => {
    const state = readState(statePath)
    if (state.corrupt) return { allowed: false, reason: 'repair_budget_corrupt' }
    const key = `scoped:${scope}`
    const previous = state.entries[key]
    if (previous !== undefined && !validScopedEntry(previous)) return { allowed: false, reason: 'repair_budget_corrupt' }
    const entry = previous === undefined ? { attempts: 0, failures: {} } : { attempts: previous.attempts, failures: { ...previous.failures } }
    if (decision) { entry.attempts = 0; entry.failures = {} }
    if (entry.attempts >= MAX_SCOPED_ATTEMPTS) return { allowed: false, reason: 'scoped_attempt_budget_exhausted', attempts: entry.attempts }
    const failureAttempts = Number(entry.failures[failure]) || 0
    if (failureAttempts >= MAX_SCOPED_FAILURES) return { allowed: false, reason: 'scoped_failure_budget_exhausted', attempts: entry.attempts, failureAttempts }
    entry.attempts += 1
    entry.failures[failure] = failureAttempts + 1
    state.entries[key] = { kind: 'scoped', attempts: entry.attempts, failures: entry.failures, lastDecision: decision || undefined }
    writeState(statePath, state)
    return { allowed: true, reason: decision ? 'explicit_decision' : 'reserved', attempts: entry.attempts, failureAttempts: entry.failures[failure] }
  })
}

export function reserveAcceptanceAttempt({ statePath, scenarioId, criterion = '', preflight = '', priorFailure = '', legacyScopes = [], allowance = '', authorizationId = '', addedAllowance = 0, initialAllowance = MAX_ACCEPTANCE_ATTEMPTS }) {
  if (!Number.isSafeInteger(initialAllowance) || initialAllowance < 1 || initialAllowance > MAX_ACCEPTANCE_ATTEMPTS) return { allowed: false, reason: 'acceptance_initial_allowance_invalid' }
  return withStateLock(statePath, () => {
    const state = readState(statePath)
    if (state.corrupt) return { allowed: false, reason: 'repair_budget_corrupt' }
    if (allowance || (authorizationId && (!Number.isSafeInteger(addedAllowance) || addedAllowance < 1 || addedAllowance > MAX_ACCEPTANCE_ATTEMPTS)) || (!authorizationId && addedAllowance !== 0)) return { allowed: false, reason: 'acceptance_authorization_required' }
    const key = `acceptance:${scenarioId}`
    const existing = state.entries[key]
    let legacyConsumed = 0
    for (const scope of legacyScopes) {
      const legacy = state.entries[`scoped:${scope}`]
      if (legacy !== undefined && !validScopedEntry(legacy)) return { allowed: false, reason: 'repair_budget_corrupt' }
      legacyConsumed = Math.max(legacyConsumed, Math.min(legacy?.attempts ?? 0, MAX_ACCEPTANCE_ATTEMPTS))
    }
    if (existing === undefined && legacyConsumed > 0) { state.entries[key] = { kind: 'acceptance', scenarioId, consumed: legacyConsumed, remaining: Math.max(0, initialAllowance - legacyConsumed), criterion, preflight, priorFailure, authorizationHistory: [], lastOutcome: 'migrated_legacy' }; writeState(statePath, state) }
    const previous = state.entries[key]
    if (previous !== undefined && !validAcceptanceEntry(previous)) return { allowed: false, reason: 'repair_budget_corrupt' }
    const consumed = previous?.consumed ?? 0
    const authorizationHistory = previous?.authorizationHistory ? [...previous.authorizationHistory] : []
    const authorizedConsumed = authorizationHistory.reduce((total, entry) => total + entry.consumed, 0)
    const authorizedRemaining = authorizationHistory.reduce((total, entry) => total + entry.addedAllowance - entry.consumed, 0)
    const baseRemaining = Math.max(0, initialAllowance - Math.max(0, consumed - authorizedConsumed))
    // Enforce today's base cap on existing ledgers without confiscating explicit grants.
    let remaining = Math.min(previous?.remaining ?? initialAllowance, baseRemaining + authorizedRemaining)
    if (previous && remaining !== previous.remaining) { state.entries[key] = { ...previous, remaining }; writeState(statePath, state) }
    const existingAuthorization = authorizationHistory.find(({ id }) => id === authorizationId)
    if (authorizationId && existingAuthorization && existingAuthorization.consumed >= existingAuthorization.addedAllowance) return { allowed: false, reason: 'acceptance_authorization_replayed' }
    if (authorizationId && remaining > 0 && !existingAuthorization) return { allowed: false, reason: 'acceptance_authorization_not_needed', remaining }
    if (remaining <= 0) {
      if (!authorizationId) return { allowed: false, reason: 'acceptance_budget_exhausted', consumed, remaining: 0 }
      remaining += addedAllowance
      authorizationHistory.push({ id: authorizationId, addedAllowance, consumed: 0 })
    }
    const nextConsumed = consumed + 1
    const activeAuthorization = authorizationHistory.at(-1)
    if (activeAuthorization) activeAuthorization.consumed += 1
    remaining -= 1
    const entry = { kind: 'acceptance', scenarioId, consumed: nextConsumed, remaining, criterion, preflight, priorFailure, authorizationHistory, lastOutcome: 'reserved' }
    state.entries[key] = entry
    writeState(statePath, state)
    return { allowed: true, reason: authorizationId ? 'explicit_allowance' : 'reserved', consumed: nextConsumed, remaining: entry.remaining }
  })
}

function validScopedEntry(value) {
  if (value?.kind !== 'scoped' || !Number.isSafeInteger(value.attempts) || value.attempts < 0 || !value.failures || Array.isArray(value.failures) || typeof value.failures !== 'object') return false
  return Object.values(value.failures).every((count) => Number.isSafeInteger(count) && count >= 0)
}

function validAcceptanceEntry(value) {
  return value?.kind === 'acceptance' && typeof value.scenarioId === 'string' && Number.isSafeInteger(value.consumed) && value.consumed >= 0 && Number.isSafeInteger(value.remaining) && value.remaining >= 0 && typeof value.criterion === 'string' && typeof value.preflight === 'string' && typeof value.priorFailure === 'string' && Array.isArray(value.authorizationHistory) && value.authorizationHistory.every(({ id, addedAllowance, consumed }) => typeof id === 'string' && Number.isSafeInteger(addedAllowance) && addedAllowance > 0 && Number.isSafeInteger(consumed) && consumed >= 0 && consumed <= addedAllowance)
}

function writeState(statePath, state) {
  mkdirSync(dirname(statePath), { recursive: true })
  const temporary = `${statePath}.tmp-${process.pid}`
  writeFileSync(temporary, `${JSON.stringify({ version: 1, entries: state.entries })}\n`)
  renameSync(temporary, statePath)
}

function withStateLock(statePath, operation) {
  mkdirSync(dirname(statePath), { recursive: true })
  const lockPath = `${statePath}.lock`
  const started = Date.now()
  let descriptor
  while (descriptor === undefined) {
    try { descriptor = openSync(lockPath, 'wx') } catch (error) {
      if (error.code !== 'EEXIST') throw error
      try { if (Date.now() - statSync(lockPath).mtimeMs > STALE_LOCK_MS) unlinkSync(lockPath) } catch {}
      if (Date.now() - started >= LOCK_TIMEOUT_MS) throw new Error('repair_budget_lock_timeout')
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10)
    }
  }
  try { return operation() } finally { closeSync(descriptor); unlinkSync(lockPath) }
}

function readState(statePath) {
  if (!existsSync(statePath)) return { entries: {}, corrupt: false }
  try {
    const state = JSON.parse(readFileSync(statePath, 'utf8'))
    if (state?.version !== 1 || typeof state.entries !== 'object' || state.entries === null) return { entries: {}, corrupt: true }
    return { entries: state.entries, corrupt: false }
  } catch { return { entries: {}, corrupt: true } }
}
