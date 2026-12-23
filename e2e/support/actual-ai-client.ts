import { expect, type Browser, type Frame, type Page } from '@playwright/test'
import { execFileSync, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { createHash } from 'node:crypto'
import { actualAiModels, createModelSupervisor, resolveActualAiPolicy, sanitizeActualAiAttempt } from '../../scripts/actual-ai-launch-policy.mjs'

export type ActualAiPreflightInput = {
  pairingId: string
  activeThemeId: string
  mode: 'light' | 'dark'
  target: 'active-theme'
  storage: 'sessionStorage' | 'localStorage'
  confirmation: 'pending' | 'approved'
  pairingContext: 'pending' | 'bound'
}

export type ActualAiLaunchDependencies = {
  resolveGoal: () => string
  reserve: (goal: string, decision: string, metadata?: { scenarioId: string; criterion: string; preflight: string; priorFailure: string; authorizationId: string; addedAllowance: number }) => void
  readConfig: () => string
  loadProfile: (config: string, model?: string) => { config: string; goal: string }
  loadNormalProfile: (config: string, model?: string) => { config: string; goal: string }
  typeCheck: () => void
  spawnProcess: typeof spawn
}

export type ActualAiLaunchOptions = {
  agent?: string
  goal?: string
  normalAgent?: boolean
  scenarioId?: string
  criterion?: string
  priorFailure?: string
  authorizationId?: string
  addedAllowance?: number
  model?: string
  maxAttempts?: number
}

export type ActualAiApprovalLoopOptions = {
  deadlineMs?: number
  pollIntervalMs?: number
  readDialogOperationId?: () => Promise<string | null>
}

export type ActualAiApprovalLoopResult = {
  approvedOperationIds: string[]
  rejectedOperationIds: string[]
}

export function pendingActualAiApprovalIds(events: ReadonlyArray<Record<string, unknown>>, approvedIds: ReadonlySet<string>): string[] {
  const pending: string[] = []
  const actions: Map<string, string> = new Map()
  const actionByCallId: Map<string, string> = new Map()
  const operationByCallId: Map<string, string> = new Map()
  const terminal: Set<string> = new Set()
  for (const event of events) {
    const operationId: string | undefined = typeof event.operationId === 'string' ? event.operationId : undefined
    const callId: string | undefined = typeof event.callId === 'string' ? event.callId : undefined
    const args: Record<string, unknown> | undefined = event.args && typeof event.args === 'object' ? event.args as Record<string, unknown> : undefined
    if (operationId && typeof args?.action === 'string') actions.set(operationId, args.action)
    if (callId && typeof args?.action === 'string') actionByCallId.set(callId, args.action)
    if (operationId && callId) operationByCallId.set(callId, operationId)
    if (operationId && ['rejected', 'approved'].includes(typeof event.status === 'string' ? event.status : '')) terminal.add(operationId)
  }
  for (const event of events) {
    const tool: string = typeof event.tool === 'string' ? event.tool : ''
    const eventOperationId: string | undefined = typeof event.operationId === 'string' ? event.operationId : undefined
    const callId: string | undefined = typeof event.callId === 'string' ? event.callId : undefined
    const operationId: string | undefined = eventOperationId ?? (callId ? operationByCallId.get(callId) : undefined)
    const args: Record<string, unknown> | undefined = event.args && typeof event.args === 'object' ? event.args as Record<string, unknown> : undefined
    const action: string | undefined = operationId ? actions.get(operationId) ?? (callId ? actionByCallId.get(callId) : undefined) ?? (typeof args?.action === 'string' ? args.action : undefined) : undefined
    if (!operationId || !['filament-theme-builder_local_theme_token_operation', 'filament-theme-builder_local_theme_import_preview'].includes(tool) || event.status !== 'pending' || terminal.has(operationId) || approvedIds.has(operationId) || pending.includes(operationId) || (tool.endsWith('local_theme_token_operation') && ['discover', 'read'].includes(action ?? ''))) continue
    pending.push(operationId)
  }
  return pending
}

export function readActualAiPhaseEvents(phasePath: string): Record<string, unknown>[] {
  if (!existsSync(phasePath)) return []
  return readFileSync(phasePath, 'utf8').trim().split('\n').filter(Boolean).map((line: string): Record<string, unknown> => JSON.parse(line) as Record<string, unknown>)
}

export function readActualAiPhaseState(phasePath: string): { toolsStarted: boolean; malformed: boolean } {
  if (!existsSync(phasePath)) return { toolsStarted: false, malformed: false }
  const contents: string = readFileSync(phasePath, 'utf8')
  let toolsStarted: boolean = false
  for (const line of contents.split('\n').filter(Boolean)) {
    try {
      const event: unknown = JSON.parse(line)
      if (!event || typeof event !== 'object' || Array.isArray(event)) return { toolsStarted, malformed: true }
      if (typeof (event as Record<string, unknown>).tool === 'string') toolsStarted = true
    } catch { return { toolsStarted, malformed: true } }
  }
  return { toolsStarted, malformed: false }
}

export async function runActualAiApprovalLoop(page: Page, ai: { child: { readonly exitCode: number | null }; phasePath: string; output: () => string }, options: ActualAiApprovalLoopOptions = {}): Promise<ActualAiApprovalLoopResult> {
  const deadline: number = Date.now() + (options.deadlineMs ?? 180_000)
  const interval: number = options.pollIntervalMs ?? 250
  const readDialogOperationId: () => Promise<string | null> = options.readDialogOperationId ?? (async (): Promise<string | null> => page.getByRole('dialog', { name: 'Import preview', exact: true }).getAttribute('data-operation-id'))
  const clickedIds: Set<string> = new Set()
  const approvedOperationIds: string[] = []
  const rejectedOperationIds: string[] = []
  const dialog: import('@playwright/test').Locator = page.getByRole('dialog', { name: 'Import preview', exact: true })
  while (Date.now() < deadline) {
    let phaseEvents: Record<string, unknown>[] = readActualAiPhaseEvents(ai.phasePath)
    checkProvider(phaseEvents, ai.output())
    const dialogVisible: boolean = await dialog.isVisible().catch((): boolean => false)
    if (dialogVisible && await dialog.getByRole('alert').isVisible().catch((): boolean => false)) throw new Error(`actual_ai_confirmation_failed:${(await dialog.getAttribute('data-operation-id')) ?? 'unknown'}`)
    // Browser awaits can race a terminal event and process exit; adjudicate a fresh snapshot.
    phaseEvents = readActualAiPhaseEvents(ai.phasePath)
    checkProvider(phaseEvents, ai.output())
    for (const event of phaseEvents) {
      if (typeof event.operationId !== 'string') continue
      if (event.status === 'rejected' && !rejectedOperationIds.includes(event.operationId)) rejectedOperationIds.push(event.operationId)
      if (event.status === 'approved' && clickedIds.has(event.operationId) && !approvedOperationIds.includes(event.operationId)) approvedOperationIds.push(event.operationId)
    }
    const candidates: string[] = pendingActualAiApprovalIds(phaseEvents, clickedIds)
    const unconfirmed: string[] = [...clickedIds].filter((id: string): boolean => !approvedOperationIds.includes(id) && !rejectedOperationIds.includes(id))
    if (ai.child.exitCode !== null) {
      if (candidates.length > 0 || unconfirmed.length > 0) throw new Error(`actual_ai_exit_with_pending_approval:${[...candidates, ...unconfirmed].join(',')}`)
      return { approvedOperationIds, rejectedOperationIds }
    }
    if (!dialogVisible) { await new Promise<void>((resolveDelay: () => void): void => { setTimeout(resolveDelay, interval) }); continue }
    const dialogOperationId: string | null = await readDialogOperationId()
    if (!dialogOperationId) { await new Promise<void>((resolveDelay: () => void): void => { setTimeout(resolveDelay, interval) }); continue }
    const operationId: string | undefined = candidates.find((candidate: string): boolean => candidate === dialogOperationId)
    if (!operationId) { await new Promise<void>((resolveDelay: () => void): void => { setTimeout(resolveDelay, interval) }); continue }
    const confirmButton: import('@playwright/test').Locator = dialog.getByRole('button', { name: 'Confirm import' })
    if (!await confirmButton.isEnabled().catch((): boolean => false)) { await new Promise<void>((resolveDelay: () => void): void => { setTimeout(resolveDelay, interval) }); continue }
    const freshEvents: Record<string, unknown>[] = readActualAiPhaseEvents(ai.phasePath)
    const freshCandidates: string[] = pendingActualAiApprovalIds(freshEvents, clickedIds)
    const freshDialogOperationId: string | null = await readDialogOperationId()
    if (freshDialogOperationId !== operationId || !freshCandidates.includes(operationId)) continue
    if (!await confirmButton.isEnabled().catch((): boolean => false)) continue
    try { await confirmButton.click() } catch { continue }
    clickedIds.add(operationId)
    // Reobserve terminal MCP results and dialog errors; a click is not an approval.
    await new Promise<void>((resolveDelay: () => void): void => { setTimeout(resolveDelay, interval) })
  }
  throw new Error(`actual_ai_approval_timeout:${pendingActualAiApprovalIds(readActualAiPhaseEvents(ai.phasePath), new Set()).join(',')}`)
}

export function validateActualAiPreflight(input: ActualAiPreflightInput): void {
  if (!/^[a-f0-9]{64}$/.test(input.pairingId)) throw new Error('actual_ai_preflight_missing_or_invalid_pairing_id')
  if (!input.activeThemeId) throw new Error('actual_ai_preflight_missing_active_theme')
  if (!['light', 'dark'].includes(input.mode)) throw new Error('actual_ai_preflight_invalid_mode')
  if (input.target !== 'active-theme') throw new Error('actual_ai_preflight_invalid_target')
  if (!['sessionStorage', 'localStorage'].includes(input.storage)) throw new Error('actual_ai_preflight_invalid_storage')
  if (!['pending', 'approved'].includes(input.confirmation)) throw new Error('actual_ai_preflight_invalid_confirmation')
  if (!['pending', 'bound'].includes(input.pairingContext)) throw new Error('actual_ai_preflight_invalid_pairing_context')
}

export async function readActualAiPreflight(page: Page, pairingId: string): Promise<ActualAiPreflightInput> {
  const observedPairingId: string = (await page.getByTestId('pairing-id').textContent())?.trim() ?? ''
  if (observedPairingId !== pairingId) throw new Error('actual_ai_preflight_pairing_id_mismatch')
  const activeThemeId: string = await page.evaluate((): string => sessionStorage.getItem('ftb-theme-active') ?? '')
  const activeThemeState: string = await page.evaluate((themeId: string): string => localStorage.getItem(`ftb-theme:${themeId}`) ?? '', activeThemeId)
  if (!activeThemeId || !activeThemeState) throw new Error('actual_ai_preflight_missing_active_state')
  const mode: 'light' | 'dark' = await page.getByRole('button', { name: 'Dark mode' }).first().getAttribute('aria-pressed') === 'true' ? 'dark' : 'light'
  const status: string = (await page.getByRole('status').first().textContent().catch((): string => ''))?.trim() ?? ''
  const confirmation: 'pending' | 'approved' = status.includes('connected') || status.includes('approved') ? 'approved' : 'pending'
  const pairingContext: 'pending' | 'bound' = status.includes('connected') ? 'bound' : 'pending'
  return { pairingId, activeThemeId, mode, target: 'active-theme', storage: 'sessionStorage', confirmation, pairingContext }
}

export function validateActualAiPrompt(prompt: string, pairingId: string): void {
  if (!prompt.includes(pairingId)) throw new Error('actual_ai_preflight_pairing_id_not_in_prompt')
}

export function launchActualAi(prompt: string, runDirectory: string, preflight: ActualAiPreflightInput, dependencies?: Partial<ActualAiLaunchDependencies>, options: ActualAiLaunchOptions = {}): { child: ChildProcessWithoutNullStreams; phasePath: string; output: () => string } {
  validateActualAiPreflight(preflight)
  validateActualAiPrompt(prompt, preflight.pairingId)
  const defaultDependencies: ActualAiLaunchDependencies = {
    resolveGoal: (): string => process.env.FTB_ACTUAL_AI_GOAL ?? execFileSync(process.execPath, ['--input-type=module', '-e', "import { actualAiGoal } from './scripts/opencode-mcp-profile.mjs'; process.stdout.write(actualAiGoal)"], { cwd: resolve('.'), encoding: 'utf8', timeout: 15_000 }).trim(),
    reserve: (goal: string, decision: string, metadata?: { scenarioId: string; criterion: string; preflight: string; priorFailure: string; authorizationId: string; addedAllowance: number }): void => { const reservationEnv: NodeJS.ProcessEnv = { ...process.env, FTB_ACTUAL_AI_GOAL: goal, FTB_ACTUAL_AI_SCENARIO_ID: metadata?.scenarioId ?? goal, FTB_ACTUAL_AI_CRITERION: metadata?.criterion ?? '', FTB_ACTUAL_AI_PREFLIGHT: metadata?.preflight ?? '', FTB_ACTUAL_AI_PRIOR_FAILURE: metadata?.priorFailure ?? '', FTB_ACTUAL_AI_AUTHORIZATION_ID: metadata?.authorizationId ?? '', FTB_ACTUAL_AI_ADDED_ALLOWANCE: String(metadata?.addedAllowance ?? 0), FTB_ACTUAL_AI_GUARD_PATH: resolve('.git/ftb-actual-ai-task-budget.json'), FTB_ACTUAL_AI_GUARD_DECISION: decision }; execFileSync(process.execPath, ['--input-type=module', '-e', "import { reserveTaskAttempt } from './scripts/actual-ai-task-guard.mjs'; const result = reserveTaskAttempt({ statePath: process.env.FTB_ACTUAL_AI_GUARD_PATH, goal: process.env.FTB_ACTUAL_AI_GOAL, scenarioId: process.env.FTB_ACTUAL_AI_SCENARIO_ID, failure: process.env.FTB_ACTUAL_AI_RESERVATION_FAILURE ?? 'launcher', decision: process.env.FTB_ACTUAL_AI_GUARD_DECISION ?? '', authorizationId: process.env.FTB_ACTUAL_AI_AUTHORIZATION_ID ?? '', addedAllowance: Number(process.env.FTB_ACTUAL_AI_ADDED_ALLOWANCE ?? 0), criterion: process.env.FTB_ACTUAL_AI_CRITERION ?? '', preflight: process.env.FTB_ACTUAL_AI_PREFLIGHT ?? '', priorFailure: process.env.FTB_ACTUAL_AI_PRIOR_FAILURE ?? '' }); if (!result.allowed) throw new Error(`actual_ai_launcher_reservation:${result.reason}`)"], { cwd: resolve('.'), env: reservationEnv, timeout: 15_000, stdio: 'pipe' }) },
    readConfig: (): string => execFileSync('opencode', ['debug', 'config'], { timeout: 15_000, encoding: 'utf8', maxBuffer: 4_194_304 }),
    loadProfile: (config: string, model?: string): { config: string; goal: string } => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', "import {readFileSync} from 'node:fs'; import {actualAiConfigContent,actualAiGoal} from './scripts/opencode-mcp-profile.mjs'; process.stdout.write(JSON.stringify({config:actualAiConfigContent(JSON.parse(readFileSync(0,'utf8')), {model: process.argv[1]}),goal:actualAiGoal}));", model ?? ''], { input: config, encoding: 'utf8', timeout: 15_000 })) as { config: string; goal: string },
    loadNormalProfile: (config: string, model?: string): { config: string; goal: string } => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', "import {readFileSync} from 'node:fs'; import {actualAiNormalConfigContent,actualAiNormalGoal} from './scripts/opencode-mcp-profile.mjs'; process.stdout.write(JSON.stringify({config:actualAiNormalConfigContent(JSON.parse(readFileSync(0,'utf8')), {model: process.argv[1]}),goal:actualAiNormalGoal}));", model ?? ''], { input: config, encoding: 'utf8', timeout: 15_000 })) as { config: string; goal: string },
    typeCheck: (): void => { execFileSync('npm', ['run', 'type-check:e2e'], { cwd: resolve('.'), stdio: 'pipe', timeout: 120_000 }) },
    spawnProcess: spawn,
  }
  const launchDependencies: ActualAiLaunchDependencies = { ...defaultDependencies, ...dependencies }
  const policy: ReturnType<typeof resolveActualAiPolicy> = resolveActualAiPolicy({ requestedModel: options.model ?? process.env.FTB_MCP_TEST_MODEL ?? actualAiModels.deepseek, maxAttempts: options.maxAttempts })
  const goal: string = options.goal ?? launchDependencies.resolveGoal()
  const scenarioId: string = options.scenarioId ?? process.env.FTB_ACTUAL_AI_SCENARIO_ID ?? 'ftb-055-cyberpunk-neon'
  const criterion: string = options.criterion ?? 'browser-approved-canonical-mutation'
  const preflightEvidence: string = createHash('sha256').update(JSON.stringify(preflight)).digest('hex')
  launchDependencies.typeCheck()
  launchDependencies.reserve(goal, process.env.FTB_ACTUAL_AI_GUARD_DECISION ?? '', { scenarioId, criterion, preflight: preflightEvidence, priorFailure: options.priorFailure ?? process.env.FTB_ACTUAL_AI_PRIOR_FAILURE ?? 'none', authorizationId: options.authorizationId ?? process.env.FTB_ACTUAL_AI_AUTHORIZATION_ID ?? '', addedAllowance: options.addedAllowance ?? Number(process.env.FTB_ACTUAL_AI_ADDED_ALLOWANCE ?? 0) })
  const config: string = launchDependencies.readConfig()
  const phasePath: string = resolve(runDirectory, 'phases.ndjson')
  mkdirSync(resolve(runDirectory), { recursive: true })
  const policyPath: string = resolve(runDirectory, 'model-policy.json')
  writeFileSync(policyPath, '', { mode: 0o600 })
  const attemptEnvironment: (model: string) => NodeJS.ProcessEnv = (model: string): NodeJS.ProcessEnv => {
    const profile: { config: string; goal: string } = options.normalAgent
      ? launchDependencies.loadNormalProfile(config, model)
      : launchDependencies.loadProfile(config, model)
    if (policy.initialModel === actualAiModels.free) {
      if (model !== actualAiModels.free || !options.normalAgent) throw new Error('free_profile_required')
      // Isolate saved credentials and omit paid provider keys from the child.
      return { PATH: process.env.PATH, HOME: process.env.HOME, XDG_DATA_HOME: resolve(runDirectory, 'data'), OPENCODE_CONFIG_CONTENT: profile.config, FTB_MCP_TEST_MODEL: model, FTB_ACTUAL_AI_GOAL: goal, FTB_ACTUAL_AI_SCENARIO_ID: scenarioId, FTB_ACTUAL_AI_EVIDENCE: createHash('sha256').update(profile.config).digest('hex'), FTB_ACTUAL_AI_PHASE_PATH: phasePath, FTB_ACTUAL_AI_GUARD_PATH: resolve('.git/ftb-actual-ai-task-budget.json') }
    }
    if (!options.normalAgent && profile.goal !== goal) throw new Error('actual_ai_goal_mismatch')
    return { ...process.env, OPENCODE_CONFIG_CONTENT: profile.config, FTB_MCP_TEST_MODEL: model, FTB_ACTUAL_AI_GOAL: options.normalAgent ? goal : profile.goal, FTB_ACTUAL_AI_SCENARIO_ID: scenarioId, FTB_ACTUAL_AI_EVIDENCE: createHash('sha256').update(profile.config).digest('hex'), FTB_ACTUAL_AI_PHASE_PATH: phasePath, FTB_ACTUAL_AI_GUARD_PATH: resolve('.git/ftb-actual-ai-task-budget.json') }
  }
  const child: ChildProcessWithoutNullStreams = createModelSupervisor({
    spawnProcess: launchDependencies.spawnProcess,
    command: 'opencode',
    args: ['run', '--agent', options.agent ?? 'actual-ai-orchestrator', '--format', 'json', prompt],
    env: process.env,
    policy,
    loadEnvironment: attemptEnvironment,
    toolPhaseState: (): { toolsStarted: boolean; malformed: boolean } => readActualAiPhaseState(phasePath),
    sideEffectObserved: (): boolean => readActualAiPhaseEvents(phasePath).some((event: Record<string, unknown>): boolean => {
      if (event.mutationResult !== undefined) return true
      const args: Record<string, unknown> | undefined = event.args && typeof event.args === 'object' ? event.args as Record<string, unknown> : undefined
      return event.tool === 'filament-theme-builder_local_theme_import_preview' || (event.tool === 'filament-theme-builder_local_theme_token_operation' && !['discover', 'read'].includes(typeof args?.action === 'string' ? args.action : ''))
    }),
    onAttempt: (attempt: Record<string, unknown>): void => {
      writeFileSync(policyPath, `${JSON.stringify(sanitizeActualAiAttempt(attempt))}\n`, { mode: 0o600, flag: 'a' })
    },
  }) as unknown as ChildProcessWithoutNullStreams
  child.stdin.end()
  let output: string = ''
  const collect: (chunk: Buffer) => void = (chunk: Buffer): void => { output = (output + chunk.toString()).slice(-262_144) }
  child.stdout.on('data', collect)
  child.stderr.on('data', collect)
  child.on('error', (error: Error): void => { output += error.message })
  return { child, phasePath, output: (): string => output }
}

export function checkProvider(events: Record<string, unknown>[], output: string): void {
  const failure: Record<string, unknown> | undefined = events.find((e: Record<string, unknown>): boolean => e.phase === 'provider_error')
  if (failure) throw new Error(`actual_ai_${failure.category === 'quota' ? 'quota' : failure.category === 'authentication' ? 'authentication' : 'client_error'}`)
  if (!events.length && /free usage limit reached|quota exceeded/i.test(output)) throw new Error('actual_ai_quota')
  if (!events.length && /authentication failed|invalid api key/i.test(output)) throw new Error('actual_ai_authentication')
}

export async function awaitAiPhase(ai: ReturnType<typeof launchActualAi>, predicate: (event: Record<string, unknown>) => boolean): Promise<Record<string, unknown>> {
  const end: number = Date.now() + 180_000
  while (Date.now() < end) {
    const events: Record<string, unknown>[] = readActualAiPhaseEvents(ai.phasePath)
    checkProvider(events, ai.output())
    const match: Record<string, unknown> | undefined = events.find(predicate)
    if (match) return match
    if (ai.child.exitCode !== null || ai.child.signalCode) throw new Error('actual_ai_exit_before_phase')
    await new Promise<void>((done: () => void): void => { setTimeout(done, 200) })
  }
  throw new Error('actual_ai_phase_timeout')
}

export async function finishActualAi(ai: ReturnType<typeof launchActualAi>, timeoutMs: number = 60_000): Promise<void> {
  await expect.poll((): number | null => ai.child.exitCode, { timeout: timeoutMs }).not.toBeNull()
  expect(ai.child.exitCode).toBe(0)
  checkProvider(readActualAiPhaseEvents(ai.phasePath), ai.output())
  const metadataPath: string = resolve(dirname(ai.phasePath), 'session-metadata.json')
  if (!existsSync(metadataPath)) throw new Error('actual_ai_metadata_missing')
  const metadata: Record<string, unknown> = JSON.parse(readFileSync(metadataPath, 'utf8'))
  if (metadata.complete !== true || !metadata.toolCalls) throw new Error('actual_ai_metadata_incomplete')
}

export async function assertActualAiEndState(page: Page, expected: { themeName: string; schemaVersion: number; activeThemeId?: string }): Promise<{ activeId: string; name: string; state: Record<string, unknown> }> {
  const result: { activeId: string; name: string; state: Record<string, unknown> } = await page.evaluate((): { activeId: string; name: string; state: Record<string, unknown> } => {
    const activeId: string = sessionStorage.getItem('ftb-theme-active') ?? ''
    const themes: Array<{ id: string; name: string }> = JSON.parse(localStorage.getItem('ftb-themes') ?? '[]') as Array<{ id: string; name: string }>
    const active: { id: string; name: string } | undefined = themes.find(({ id }: { id: string }): boolean => id === activeId)
    return { activeId, name: active?.name ?? '', state: JSON.parse(localStorage.getItem(`ftb-theme:${activeId}`) ?? '{}') as Record<string, unknown> }
  })
  expect(result.name).toBe(expected.themeName)
  expect(result.state.schemaVersion).toBe(expected.schemaVersion)
  if (expected.activeThemeId !== undefined) expect(result.activeId).toBe(expected.activeThemeId)
  return result
}

export async function assertExistingThemeAcceptance(page: Page, phaseEvents: ReadonlyArray<Record<string, unknown>>, expected: { themeId: string; lightBefore: string; darkIdentity: string; lockedLightIdentity: string; darkValue: string; baselineSuccess?: unknown }): Promise<void> {
  const mutationResults: Array<Record<string, unknown>> = phaseEvents.map((event: Record<string, unknown>): Record<string, unknown> | null | undefined => event.mutationResult as Record<string, unknown> | null | undefined).filter((result: Record<string, unknown> | null | undefined): result is Record<string, unknown> => result !== null && result !== undefined)
  expect(mutationResults.length).toBeGreaterThan(0)
  const batchRequested: boolean = phaseEvents.some((event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_token_operation' && (event.args as Record<string, unknown> | undefined)?.action === 'apply-values')
  const typedBatchResults: Array<Record<string, unknown>> = mutationResults.filter((result: Record<string, unknown>): boolean => Array.isArray(result.effectiveDiff) && result.effectiveDiff.length > 0)
  const appliedIdentities: string[] = typedBatchResults.flatMap((result: Record<string, unknown>): string[] => Array.isArray(result.applied) ? result.applied.filter((value: unknown): value is string => typeof value === 'string') : [])
  const diffIdentities: string[] = typedBatchResults.flatMap((result: Record<string, unknown>): string[] => Array.isArray(result.effectiveDiff) ? result.effectiveDiff.flatMap((entry: unknown): string[] => entry && typeof entry === 'object' && typeof (entry as Record<string, unknown>).identity === 'string' ? [String((entry as Record<string, unknown>).identity)] : []) : [])
  if (batchRequested) {
    expect(typedBatchResults.length).toBeGreaterThan(0); expect(appliedIdentities).toContain(expected.darkIdentity)
    expect(typedBatchResults.some((result: Record<string, unknown>): boolean => Array.isArray(result.skipped) && result.skipped.some((entry: unknown): boolean => entry !== null && typeof entry === 'object' && (entry as Record<string, unknown>).identity === expected.lockedLightIdentity && (entry as Record<string, unknown>).reason === 'locked'))).toBe(true)
    expect(diffIdentities).toContain(expected.darkIdentity)
    expect(typedBatchResults.every((result: Record<string, unknown>): boolean => result.ok === true && result.persisted === true && result.previewStatus === 'applied' && result.observed === false)).toBe(true)
  } else { expect(mutationResults.some((result: Record<string, unknown>): boolean => Array.isArray(result.applied) && result.applied.includes(expected.darkIdentity) && result.persisted === true)).toBe(true); expect(phaseEvents.some((event: Record<string, unknown>): boolean => event.status === 'rejected' && event.errorCategory === 'locked')).toBe(true) }
  await page.reload()
  expect(await page.evaluate((): string => sessionStorage.getItem('ftb-theme-active') ?? '')).toBe(expected.themeId)
  const persisted: { state: Record<string, unknown> } = await assertActualAiEndState(page, { themeName: 'Existing Batch Draft', schemaVersion: 10, activeThemeId: expected.themeId })
  const foundations: Record<string, unknown> = persisted.state.foundations as Record<string, unknown>
  const palettes: Record<string, unknown> = foundations.palettes as Record<string, unknown>
  const primary: Record<string, unknown> = palettes.primary as Record<string, unknown>
  expect((primary.dark as Record<string, unknown>).overrides).toMatchObject({ 500: expected.darkValue })
  expect((primary.overrides as Record<string, unknown>)[500]).toBe(expected.lightBefore)
  expect(foundations.provenanceVersion).toBe(1)
  expect(foundations.explicitPaths).toEqual(expect.arrayContaining(['palettes.primary.dark.overrides.500']))
  if (expected.baselineSuccess !== undefined) expect((foundations.palettes as Record<string, unknown>).success).toEqual(expected.baselineSuccess)
  const runtime: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
  expect(runtime).toBeDefined()
  await expect.poll(async (): Promise<string> => runtime!.locator('html').evaluate((element: HTMLElement): string => getComputedStyle(element).getPropertyValue('--ftb-palette-primary-500').trim())).toBe(expected.lightBefore)
  await page.getByRole('button', { name: 'Dark mode' }).first().click()
  await expect.poll(async (): Promise<string> => runtime!.locator('html').evaluate((element: HTMLElement): string => getComputedStyle(element).getPropertyValue('--ftb-palette-primary-500').trim())).toBe(expected.darkValue)
}

export function writeActualAiEvidence(directory: string, evidence: Record<string, unknown>): void {
  mkdirSync(directory, { recursive: true })
  const safe: unknown = sanitizeTranscriptValue(evidence)
  writeFileSync(resolve(directory, 'evidence.json'), `${JSON.stringify(safe, null, 2)}\n`, { mode: 0o600 })
}

export function summarizeActualAiOutput(output: string): { sessionIds: string[]; models: string[] } {
  const sessionIds: Set<string> = new Set()
  const models: Set<string> = new Set()
  for (const line of output.split('\n')) {
    try { collectRunMetadata(JSON.parse(line) as unknown, sessionIds, models) } catch { /* Non-JSON launcher output is not evidence. */ }
  }
  return { sessionIds: [...sessionIds].slice(0, 4), models: [...models].slice(0, 4) }
}

function collectRunMetadata(value: unknown, sessionIds: Set<string>, models: Set<string>): void {
  if (Array.isArray(value)) { for (const entry of value) collectRunMetadata(entry, sessionIds, models); return }
  if (!value || typeof value !== 'object') return
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === 'string' && key.toLowerCase() === 'sessionid') sessionIds.add(entry.slice(0, 120))
    if (typeof entry === 'string' && ['modelid', 'model', 'model_name'].includes(key.toLowerCase())) models.add(entry.slice(0, 120))
    collectRunMetadata(entry, sessionIds, models)
  }
}

export async function savePromptEvidence(browser: Browser, prompt: string, directory: string, operationId: string): Promise<void> {
  const page: Page = await browser.newPage({ viewport: { width: 1400, height: 1100 } })
  const displayPrompt: string = prompt.split(' Canonical document:')[0]!
  try {
    await page.setContent('<main style="padding:40px;font:18px/1.6 monospace;background:#0b1020;color:#e0f2fe"><h1>Selected model → Filament Theme Builder MCP</h1><p>Generated summary · not an authentic session capture</p><pre style="white-space:pre-wrap"></pre><p id="result"></p></main>')
    await page.locator('pre').textContent()
    await page.locator('pre').evaluate((element: HTMLElement, value: string): void => { element.textContent = value }, displayPrompt)
    await page.locator('#result').evaluate((element: HTMLElement, value: string): void => { element.textContent = value }, `Observed operation: ${operationId} · approved`)
    await page.screenshot({ path: resolve(directory, 'generated-summary.png'), fullPage: true })
    writeFileSync(resolve(directory, 'generated-summary.txt'), `Generated summary only; not an authentic session capture.\n\n${displayPrompt}\n\nObserved operation: ${operationId}\nStatus: approved\n`)
  } finally { await page.close() }
}

export function sanitizeFailureValue(value: string): string {
  return value
    .replace(/\b(?:token|csrf|tab[-_]?key|authorization|sessionid|pairingid)\s*=\s*[^\s,;]+/gi, '[redacted]')
    .replace(/([?&])(?:cookie|csrf|tab[-_]?key|authorization|token|sessionid|pairingid)=[^&\s]*/gi, '$1[redacted]')
    .replace(/((?:cookie|x-csrf-token|x-ftb-tab-key|authorization):\s*)(?:Bearer\s+[^\s,;]+|[^\s,;]+)/gi, '$1[redacted]')
    .replace(/(\\?"?(?:cookie|csrf|x-csrf-token|x-ftb-tab-key|set-cookie|authorization|token|sessionid|pairingid)\\?"?\s*:\s*\\?"?)[^"\\},\s]*/gi, '$1[redacted]')
    .slice(0, 500)
}

export function sanitizeTranscriptTail(output: string, limit: number = 20): string[] {
  return output.split('\n').filter((line: string): boolean => line.length > 0).slice(-limit).map((line: string): string => {
    try {
      const parsed: unknown = JSON.parse(line)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return sanitizeFailureValue(line)
      const safe: Record<string, unknown> = {}
      for (const key of ['phase', 'status', 'error', 'error_category', 'errorCategory', 'operation_id', 'operationId', 'tool', 'reason', 'mutation_result', 'mutationResult']) if (key in parsed) safe[key] = sanitizeTranscriptValue((parsed as Record<string, unknown>)[key])
      return JSON.stringify(safe).slice(0, 2_000)
    } catch { return sanitizeFailureValue(line) }
  })
}

function sanitizeTranscriptValue(value: unknown, depth: number = 0): unknown {
  if (depth >= 4) return '[omitted:depth]'
  if (value === null || typeof value === 'boolean' || typeof value === 'number') return value
  if (typeof value === 'string') return sanitizeFailureValue(value)
  if (Array.isArray(value)) return value.slice(0, 64).map((entry: unknown): unknown => sanitizeTranscriptValue(entry, depth + 1))
  if (typeof value === 'object') return Object.fromEntries(Object.entries(value).slice(0, 64).map(([key, entry]: [string, unknown]): [string, unknown] => [key, /^(?:token|secret|password|credential|authorization|cookie|csrf|session|pairing|tab[-_]?key)$/i.test(key) ? '[redacted]' : sanitizeTranscriptValue(entry, depth + 1)]))
  return null
}

export async function captureSanitizedFailure(page: Page, directory: string, details: { phase: string; status: string; reason: string; timingMs: number; errors: string[]; networkEvents: string[]; transcriptTail?: string[]; relayTraffic?: string[] }): Promise<void> {
  mkdirSync(directory, { recursive: true })
  const bounded: Record<string, unknown> = {
    phase: sanitizeFailureValue(details.phase), status: sanitizeFailureValue(details.status), reason: sanitizeFailureValue(details.reason), timingMs: Math.max(0, Math.min(details.timingMs, 86_400_000)),
    errors: details.errors.slice(-20).map(sanitizeFailureValue), networkEvents: details.networkEvents.filter((event: string): boolean => event.includes('/local-theme/relay/')).slice(-50).map(sanitizeFailureValue),
    transcriptTail: sanitizeTranscriptTail((details.transcriptTail ?? []).join('\n')), relayTraffic: (details.relayTraffic ?? details.networkEvents).filter((event: string): boolean => event.includes('/local-theme/relay/')).slice(-50).map(sanitizeFailureValue),
  }
  writeFileSync(resolve(directory, 'failure.json'), `${JSON.stringify(bounded, null, 2)}\n`, { mode: 0o600 })
  try { await page.screenshot({ path: resolve(directory, 'failure.png'), fullPage: false }) } catch { /* JSON evidence is the durable failure artifact. */ }
}
