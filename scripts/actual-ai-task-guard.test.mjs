import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const { reserveTaskAttempt } = await import('./actual-ai-task-guard.mjs')
const { default: plugin } = await import('./actual-ai-task-plugin.mjs')
const { actualAiModels, nextActualAiAttempt, resolveActualAiPolicy, sanitizeActualAiAttempt } = await import('./actual-ai-launch-policy.mjs')

test('chart acceptance consumes exactly one durable attempt even when the goal is reworded', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-chart-ai-'))
  try {
    const statePath = join(root, 'budget.json')
    const args = { statePath, scenarioId: 'ftb-072-chart-appearance', goal: 'Chart numeric/color/keyword modes' }
    assert.equal(reserveTaskAttempt(args).allowed, true)
    assert.equal(reserveTaskAttempt({ ...args, goal: 'Same chart acceptance, different wording' }).reason, 'task_acceptance_budget_exhausted')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('export acceptance consumes a ten-run authorized sequence as single-use reservations without renewing grants', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-export-ai-budget-'))
  try {
    const args = { statePath: join(root, 'budget.json'), scenarioId: 'ftb-025-theme-export', goal: 'Authorized CSS export acceptance' }
    assert.equal(reserveTaskAttempt(args).allowed, true)
    for (let attempt = 2; attempt <= 10; attempt += 1) {
      assert.equal(reserveTaskAttempt(args).reason, 'task_acceptance_budget_exhausted')
      const grant = { ...args, authorizationId: `approved-ten-run-sequence-${attempt}`, addedAllowance: 1 }
      assert.equal(reserveTaskAttempt(grant).allowed, true)
      assert.equal(reserveTaskAttempt(grant).reason, 'task_acceptance_authorization_replayed')
    }
    assert.equal(reserveTaskAttempt({ ...args, goal: 'Reworded goal is not a new allowance' }).reason, 'task_acceptance_budget_exhausted')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('launch policy retries only transient failures, then falls back without replaying side effects', () => {
  const policy = resolveActualAiPolicy({ catalogModels: [actualAiModels.deepseek, actualAiModels.luna] })
  const attempts = [{ model: policy.initialModel }, { model: policy.initialModel }, { model: policy.initialModel }, { model: policy.initialModel }]
  assert.equal(nextActualAiAttempt({ policy, attempts, failure: 'timeout' }).action, 'fallback')
  assert.equal(nextActualAiAttempt({ policy, attempts: [{ model: policy.initialModel }], failure: 'invalid_prompt' }).reason, 'deterministic_failure')
  assert.equal(nextActualAiAttempt({ policy, attempts: [{ model: policy.initialModel }], failure: 'timeout', sideEffect: true }).reason, 'side_effect_observed')
  assert.deepEqual(sanitizeActualAiAttempt({ requestedModel: policy.requestedModel, catalogModel: policy.catalogModel, observedModel: undefined, failure: 'token=secret' }), { requestedModel: policy.requestedModel, catalogModel: policy.catalogModel, observedModel: 'unknown', failure: 'token_secret', sideEffect: false })
})

test('OpenCode plugin exposes hooks and blocks reworded dispatches for the same goal', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-task-plugin-'))
  const oldPath = process.env.FTB_ACTUAL_AI_GUARD_PATH
  const oldGoal = process.env.FTB_ACTUAL_AI_GOAL
  const oldScenario = process.env.FTB_ACTUAL_AI_SCENARIO_ID
  try {
    process.env.FTB_ACTUAL_AI_GUARD_PATH = join(root, 'budget.json')
    process.env.FTB_ACTUAL_AI_GOAL = 'FTB-055 actual MCP goal'
    process.env.FTB_ACTUAL_AI_SCENARIO_ID = 'ftb-055-build-existing-theme'
    const hooks = await plugin({})
    assert.equal(typeof hooks['tool.execute.before'], 'function')
    const invoke = (prompt) => hooks['tool.execute.before']({ tool: 'task' }, { args: { subagent_type: 'luna56', prompt } })
    await invoke('First wording')
    await invoke('Second wording')
  await assert.rejects(invoke('Third wording'), /task_acceptance_budget_exhausted/)
  } finally {
    if (oldPath === undefined) delete process.env.FTB_ACTUAL_AI_GUARD_PATH
    else process.env.FTB_ACTUAL_AI_GUARD_PATH = oldPath
    if (oldGoal === undefined) delete process.env.FTB_ACTUAL_AI_GOAL
    else process.env.FTB_ACTUAL_AI_GOAL = oldGoal
    if (oldScenario === undefined) delete process.env.FTB_ACTUAL_AI_SCENARIO_ID
    else process.env.FTB_ACTUAL_AI_SCENARIO_ID = oldScenario
    rmSync(root, { recursive: true, force: true })
  }
})

test('actual AI task guard allows two attempts then blocks the third', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-actual-ai-guard-'))
  try {
    const statePath = join(root, 'budget.json')
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'FTB-055 actual MCP goal' }).allowed, true)
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'FTB-055 actual MCP goal' }).allowed, true)
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'FTB-055 actual MCP goal' }).reason, 'task_acceptance_budget_exhausted')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('actual AI task guard reserves a fresh bounded budget for the coverage manifest scenario', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-actual-ai-coverage-guard-'))
  try {
    const statePath = join(root, 'budget.json')
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-032-coverage-manifest', goal: 'coverage goal' }).allowed, true)
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-032-coverage-manifest', goal: 'coverage goal' }).allowed, true)
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-032-coverage-manifest', goal: 'coverage goal' }).reason, 'task_acceptance_budget_exhausted')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('actual AI task guard reserves a fresh bounded budget for the topbar visibility scenario', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-actual-ai-topbar-guard-'))
  try {
    const statePath = join(root, 'budget.json')
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-topbar-visibility', goal: 'topbar goal' }).allowed, true)
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-topbar-visibility', goal: 'topbar goal' }).allowed, true)
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-topbar-visibility', goal: 'topbar goal' }).reason, 'task_acceptance_budget_exhausted')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('actual AI task guard rejects corrupt state and explicit decision is only an explicit unblock', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-actual-ai-guard-corrupt-'))
  try {
    const statePath = join(root, 'budget.json')
    writeFileSync(statePath, '{broken')
    assert.throws(() => reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'FTB-055 actual MCP goal' }), /actual_ai_task_guard_corrupt/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('stable scenario ids ignore goal wording; only a one-use authorization adds finite allowance', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-actual-ai-stable-goal-'))
  const statePath = join(root, 'budget.json')
  try {
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'stable-goal', failure: 'spawn' }).allowed, true)
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'renamed-goal', failure: 'spawn' }).allowed, true)
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'renamed-goal', failure: 'spawn' }).allowed, false)
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'renamed-goal', failure: 'spawn', authorizationId: 'auth-1', addedAllowance: 1 }).reason, 'task_explicit_allowance')
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'renamed-goal', failure: 'spawn', authorizationId: 'auth-1', addedAllowance: 1 }).allowed, false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('cancelled and corrupt dispatches consume the same bounded reservation and never spawn a third attempt', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-actual-ai-cancelled-'))
  const statePath = join(root, 'budget.json')
  try {
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'cancel-goal', failure: 'cancelled' }).allowed, true)
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'cancel-goal', failure: 'cancelled' }).allowed, true)
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'cancel-goal', failure: 'cancelled' }).allowed, false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('malformed scoped counters fail closed instead of being normalized into a fresh budget', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-actual-ai-malformed-ledger-'))
  const statePath = join(root, 'budget.json')
  try {
    writeFileSync(statePath, JSON.stringify({ version: 1, entries: { 'scoped:goal': { kind: 'scoped', attempts: -1, failures: { spawn: 0 } } } }))
    assert.throws(() => reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'goal', failure: 'spawn' }), /actual_ai_task_guard_corrupt/)
    writeFileSync(statePath, JSON.stringify({ version: 1, entries: { 'scoped:goal': { kind: 'scoped', attempts: 1, failures: { spawn: Number.NaN } } } }))
    assert.throws(() => reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'goal', failure: 'spawn' }), /actual_ai_task_guard_corrupt/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('renamed goals cannot bypass a migrated exhausted historical alias or unknown scenario ids', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-actual-ai-alias-'))
  try {
    const statePath = join(root, 'budget.json')
    const historicalGoal = 'Use the native Filament Theme Builder MCP tools to create one theme with cyan, dark page, radius, and border-width values; the user reviews each browser proposal before confirmation, then verify persistence and rendering.'
    writeFileSync(statePath, JSON.stringify({ version: 1, entries: { [`scoped:${historicalGoal}`]: { kind: 'scoped', attempts: 2, failures: { dispatch: 2 } } } }))
    assert.equal(reserveTaskAttempt({ statePath, scenarioId: 'ftb-055-build-existing-theme', goal: 'renamed-goal' }).reason, 'task_acceptance_budget_exhausted')
    assert.throws(() => reserveTaskAttempt({ statePath, scenarioId: 'renamed-goal', goal: 'renamed-goal' }), /actual_ai_task_scenario_unknown/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
