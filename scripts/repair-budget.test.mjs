import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const { recordRepairAttempt, repairDecision, reserveAcceptanceAttempt, reserveRepairAttempt } = await import('./repair-budget.mjs')
const { reserveTaskAttempt } = await import('./actual-ai-task-guard.mjs')

test('existing chart entries cannot retain an unauthorized legacy base attempt', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-chart-legacy-base-'))
  const statePath = join(directory, 'repair.json')
  const scenarioId = 'ftb-072-chart-appearance'
  try {
    assert.equal(reserveAcceptanceAttempt({ statePath, scenarioId }).remaining, 1)
    const args = { statePath, scenarioId, goal: 'Chart acceptance with legacy state' }
    assert.equal(reserveTaskAttempt(args).reason, 'task_acceptance_budget_exhausted')
    assert.equal(JSON.parse(readFileSync(statePath, 'utf8')).entries[`acceptance:${scenarioId}`].remaining, 0)
    assert.equal(reserveTaskAttempt({ ...args, authorizationId: 'new-explicit-grant', addedAllowance: 1 }).allowed, true)
    assert.equal(reserveTaskAttempt({ ...args, authorizationId: 'new-explicit-grant', addedAllowance: 1 }).reason, 'task_acceptance_authorization_replayed')
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('tightening the chart base allowance preserves unconsumed explicit authorizations', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-chart-legacy-grant-'))
  const statePath = join(directory, 'repair.json')
  const scenarioId = 'ftb-072-chart-appearance'
  try {
    reserveAcceptanceAttempt({ statePath, scenarioId })
    reserveAcceptanceAttempt({ statePath, scenarioId })
    const authorization = { statePath, scenarioId, authorizationId: 'existing-explicit-grant', addedAllowance: 2 }
    assert.equal(reserveAcceptanceAttempt(authorization).remaining, 1)
    assert.equal(reserveTaskAttempt({ ...authorization, goal: 'Continue an existing authorized grant' }).remaining, 0)
    assert.equal(reserveTaskAttempt({ ...authorization, goal: 'Reworded replay' }).reason, 'task_acceptance_authorization_replayed')
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('persists a repair signature and blocks the third unsuccessful attempt without new evidence', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-repair-budget-'))
  const statePath = join(directory, 'repair.json')
  try {
    const first = recordRepairAttempt({ statePath, signature: 'same-failure', evidence: 'same-log', outcome: 'failed' })
    const second = recordRepairAttempt({ statePath, signature: 'same-failure', evidence: 'same-log', outcome: 'failed' })
    const third = repairDecision({ statePath, signature: 'same-failure', evidence: 'same-log' })
    assert.equal(first.allowed, true)
    assert.equal(second.allowed, true)
    assert.deepEqual(third, { allowed: false, reason: 'repair_budget_exhausted' })
    assert.equal(JSON.parse(readFileSync(statePath, 'utf8')).entries['same-failure'].attempts, 2)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('new evidence or an explicit decision resets the persisted repair budget', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-repair-budget-'))
  const statePath = join(directory, 'repair.json')
  try {
    recordRepairAttempt({ statePath, signature: 'same-failure', evidence: 'same-log', outcome: 'failed' })
    recordRepairAttempt({ statePath, signature: 'same-failure', evidence: 'same-log', outcome: 'failed' })
    assert.equal(repairDecision({ statePath, signature: 'same-failure', evidence: 'new-log' }).allowed, true)
    assert.equal(repairDecision({ statePath, signature: 'same-failure', evidence: 'same-log', decision: 'controller-approved' }).allowed, true)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('reservation is atomic from the workflow perspective', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-repair-budget-'))
  const statePath = join(directory, 'repair.json')
  try {
    assert.equal(reserveRepairAttempt({ statePath, signature: 'race', evidence: 'same' }).allowed, true)
    assert.equal(reserveRepairAttempt({ statePath, signature: 'race', evidence: 'same' }).allowed, true)
    assert.equal(reserveRepairAttempt({ statePath, signature: 'race', evidence: 'same' }).reason, 'repair_budget_exhausted')
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('scoped reservations remain bounded when concurrent workers race', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-scoped-race-'))
  const statePath = join(directory, 'repair.json')
  const script = "import { reserveScopedAttempt } from './scripts/repair-budget.mjs'; process.stdout.write(JSON.stringify(reserveScopedAttempt({ statePath: process.env.STATE, scope: 'goal', failure: 'spawn' })))"
  try {
    const results = await Promise.all(Array.from({ length: 4 }, () => new Promise((resolve) => {
      const child = spawn(process.execPath, ['--input-type=module', '-e', script], { cwd: process.cwd(), env: { ...process.env, STATE: statePath }, stdio: ['ignore', 'pipe', 'ignore'] })
      let output = ''
      child.stdout.on('data', (chunk) => { output += chunk.toString() })
      child.on('close', () => resolve(JSON.parse(output)))
    })))
    assert.equal(results.filter((result) => result.allowed).length, 2)
    assert.equal(results.filter((result) => !result.allowed).length, 2)
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('initial repair reservation creates a missing state directory', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-repair-budget-missing-dir-'))
  const statePath = join(root, 'nested', 'state.json')
  try {
    assert.deepEqual(reserveRepairAttempt({ statePath, signature: 'sig', evidence: 'evidence' }), { allowed: true, reason: 'reserved', attempts: 1 })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('budgets remain keyed when passing commands interleave with a failing command', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-repair-budget-interleave-'))
  const statePath = join(directory, 'repair.json')
  try {
    recordRepairAttempt({ statePath, signature: 'pass', evidence: 'same', outcome: 'passed' })
    recordRepairAttempt({ statePath, signature: 'fail', evidence: 'same', outcome: 'failed' })
    recordRepairAttempt({ statePath, signature: 'pass', evidence: 'same', outcome: 'passed' })
    recordRepairAttempt({ statePath, signature: 'fail', evidence: 'same', outcome: 'failed' })
    assert.equal(repairDecision({ statePath, signature: 'fail', evidence: 'same' }).allowed, false)
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('corrupt ledgers fail closed while explicit decisions provide an audited escape', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-repair-budget-corrupt-'))
  const statePath = join(directory, 'repair.json')
  try {
    writeFileSync(statePath, '{broken')
    assert.deepEqual(repairDecision({ statePath, signature: 'x', evidence: 'y' }), { allowed: false, reason: 'repair_budget_corrupt' })
    assert.deepEqual(reserveRepairAttempt({ statePath, signature: 'x', evidence: 'y', decision: 'controller-approved' }), { allowed: false, reason: 'repair_budget_corrupt' })
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('acceptance reservations use stable scenario ids and persist bounded evidence', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-acceptance-budget-'))
  const statePath = join(directory, 'repair.json')
  try {
    const first = reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', criterion: 'dark-palette', preflight: 'preflight-1', priorFailure: 'none' })
    const second = reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', criterion: 'dark-palette', preflight: 'preflight-2', priorFailure: 'first-timeout' })
    assert.equal(first.allowed, true)
    assert.equal(second.allowed, true)
    assert.equal(second.remaining, 0)
    const entry = JSON.parse(readFileSync(statePath, 'utf8')).entries['acceptance:ftb-055-build-existing-theme']
    assert.deepEqual(entry, { kind: 'acceptance', scenarioId: 'ftb-055-build-existing-theme', consumed: 2, remaining: 0, criterion: 'dark-palette', preflight: 'preflight-2', priorFailure: 'first-timeout', authorizationHistory: [], lastOutcome: 'reserved' })
    assert.equal(reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', criterion: 'dark-palette', preflight: 'preflight-3', priorFailure: 'same' }).allowed, false)
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('acceptance reservations migrate exhausted legacy scoped usage and allow one finite new authorization', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-acceptance-legacy-budget-'))
  const statePath = join(directory, 'repair.json')
  try {
    writeFileSync(statePath, JSON.stringify({ version: 1, entries: { 'scoped:old-goal': { kind: 'scoped', attempts: 2, failures: { dispatch: 2 } } } }))
    const result = reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', legacyScopes: ['old-goal'], authorizationId: 'new-auth', addedAllowance: 1, criterion: 'dark-palette', preflight: 'preflight', priorFailure: 'legacy' })
    assert.deepEqual(result, { allowed: true, reason: 'explicit_allowance', consumed: 3, remaining: 0 })
    const entry = JSON.parse(readFileSync(statePath, 'utf8')).entries['acceptance:ftb-055-build-existing-theme']
    assert.equal(entry.consumed, 3)
    assert.equal(entry.authorizationHistory[0].id, 'new-auth')
    assert.deepEqual(reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', legacyScopes: ['old-goal'], authorizationId: 'new-auth', addedAllowance: 1 }), { allowed: false, reason: 'acceptance_authorization_replayed' })
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('acceptance reservations reject non-authorized allowance strings', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-acceptance-allowance-'))
  const statePath = join(directory, 'repair.json')
  try {
    assert.deepEqual(reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', allowance: 'reset' }), { allowed: false, reason: 'acceptance_authorization_required' })
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('one authorization id grants a finite one-use allowance and replay cannot renew it', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-acceptance-auth-'))
  const statePath = join(directory, 'repair.json')
  try {
    reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme' })
    reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme' })
    const authorization = reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', authorizationId: 'auth-1', addedAllowance: 1, criterion: 'repair', preflight: 'p', priorFailure: 'timeout' })
    assert.equal(authorization.allowed, true)
    assert.equal(authorization.remaining, 0)
    assert.deepEqual(reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', authorizationId: 'auth-1', addedAllowance: 1 }), { allowed: false, reason: 'acceptance_authorization_replayed' })
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('one authorization grant can be consumed across two reservations without re-adding allowance', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ftb-acceptance-auth-two-'))
  const statePath = join(directory, 'repair.json')
  try {
    reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme' })
    reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme' })
    assert.equal(reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', authorizationId: 'auth-two', addedAllowance: 2 }).remaining, 1)
    assert.equal(reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', authorizationId: 'auth-two', addedAllowance: 2 }).remaining, 0)
    assert.deepEqual(reserveAcceptanceAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', authorizationId: 'auth-two', addedAllowance: 2 }), { allowed: false, reason: 'acceptance_authorization_replayed' })
  } finally { rmSync(directory, { recursive: true, force: true }) }
})
