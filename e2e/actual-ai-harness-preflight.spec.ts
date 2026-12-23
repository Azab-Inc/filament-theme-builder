import { expect, test, type Page } from '@playwright/test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { captureSanitizedFailure, launchActualAi, pendingActualAiApprovalIds, readActualAiPreflight, runActualAiApprovalLoop, sanitizeFailureValue, sanitizeTranscriptTail, validateActualAiPreflight, validateActualAiPrompt, type ActualAiApprovalLoopResult, type ActualAiLaunchDependencies, type ActualAiPreflightInput } from './support/actual-ai-client'
import { builderBaseUrl } from './urls'
import { awaitAiPhase } from './support/actual-ai-client'

test('phase waits stop on quota, authentication and early exit without leaking output', async (): Promise<void> => {
  for (const [message, reason] of [['Free usage limit reached', 'quota'], ['Invalid API key', 'authentication'], ['private details', 'exit_before_phase']] as const) {
    const ai: ReturnType<typeof launchActualAi> = { child: { exitCode: 1 } as ReturnType<typeof launchActualAi>['child'], phasePath: join(tmpdir(), 'missing-client-phase'), output: (): string => message }
    await expect(awaitAiPhase(ai, (): boolean => false)).rejects.toThrow(`actual_ai_${reason}`)
  }
})

const valid: ActualAiPreflightInput = { pairingId: 'a'.repeat(64), activeThemeId: 'theme-1', mode: 'light', target: 'active-theme', storage: 'sessionStorage', confirmation: 'pending', pairingContext: 'pending' }

test('free-only child uses isolated saved credentials and does not inherit provider keys', (): void => {
  const directory: string = mkdtempSync(join(process.cwd(), '.git/ftb-071-free-env-'))
  const previous: string | undefined = process.env.FTB_PRIVATE_PROVIDER_TEST_KEY
  let environment: NodeJS.ProcessEnv | undefined
  try {
    process.env.FTB_PRIVATE_PROVIDER_TEST_KEY = 'not-a-real-credential'
    expect((): void => { launchActualAi(`Pairing ID: ${valid.pairingId}.`, directory, valid, {
      resolveGoal: (): string => 'free-profile-fixture', reserve: (): void => undefined,
      typeCheck: (): void => undefined, readConfig: (): string => '{}',
      loadNormalProfile: (): { config: string; goal: string } => ({ config: 'free-profile', goal: 'free-profile-fixture' }),
      spawnProcess: ((_command: string, _args: string[], options: { env?: NodeJS.ProcessEnv }): never => { environment = options.env; throw new Error('stop before real spawn') }) as unknown as ActualAiLaunchDependencies['spawnProcess'],
    }, { model: 'opencode/deepseek-v4.1-flash-free', maxAttempts: 1, normalAgent: true }) }).toThrow('stop before real spawn')
    expect(environment?.FTB_PRIVATE_PROVIDER_TEST_KEY).toBeUndefined()
    expect(environment?.OPENAI_API_KEY).toBeUndefined()
    expect(environment?.XDG_DATA_HOME).toBe(join(directory, 'data'))
    expect(environment?.FTB_MCP_TEST_MODEL).toBe('opencode/deepseek-v4.1-flash-free')
    expect(environment?.HOME).toBe(process.env.HOME)
  } finally {
    if (previous === undefined) delete process.env.FTB_PRIVATE_PROVIDER_TEST_KEY
    else process.env.FTB_PRIVATE_PROVIDER_TEST_KEY = previous
    rmSync(directory, { recursive: true, force: true })
  }
})

test('actual-AI harness preflight rejects missing pairing, session, mode, and target state without spawning', (): void => {
  expect((): void => validateActualAiPreflight(valid)).not.toThrow()
  for (const [field, value] of [['pairingId', ''], ['activeThemeId', ''], ['mode', 'night'], ['target', 'other'], ['storage', 'cookie'], ['confirmation', 'unknown'], ['pairingContext', 'unknown']] as const) {
    expect((): void => validateActualAiPreflight({ ...valid, [field]: value } as ActualAiPreflightInput)).toThrow(/actual_ai_preflight_/)
  }
  expect((): void => validateActualAiPrompt(`Pairing ID: ${valid.pairingId}.`, valid.pairingId)).not.toThrow()
  expect((): void => validateActualAiPrompt('Pairing ID missing.', valid.pairingId)).toThrow(/actual_ai_preflight_pairing_id_not_in_prompt/)
})

test('launcher rejects invalid prompt and budget before config or process spawn, forwarding the explicit decision', (): void => {
  let configCalled: boolean = false
  let spawnCalled: boolean = false
  let typeCheckCalled: boolean = false
  const dependencies: Partial<ActualAiLaunchDependencies> = { readConfig: (): string => { configCalled = true; return '' }, spawnProcess: (): never => { spawnCalled = true; throw new Error('spawn must not run') } }
   expect((): void => { launchActualAi('Pairing ID missing.', '/tmp/unused', valid, dependencies) }).toThrow(/actual_ai_preflight_pairing_id_not_in_prompt/)
  let receivedDecision: string = ''
    expect((): void => { launchActualAi(`Pairing ID: ${valid.pairingId}.`, '/tmp/unused', valid, { ...dependencies, typeCheck: (): void => { typeCheckCalled = true }, reserve: (_goal: string, decision: string): never => { receivedDecision = decision; throw new Error('budget exhausted') } }) }).toThrow('budget exhausted')
  expect(receivedDecision).toBe(process.env.FTB_ACTUAL_AI_GUARD_DECISION ?? '')
  expect(configCalled).toBe(false)
  expect(spawnCalled).toBe(false)
  expect(typeCheckCalled).toBe(true)
})

test('normal Build launch keeps ordinary tools and uses the current FTB tool names without the orchestrator profile', (): void => {
  let spawnArgs: string[] = []
  let loadedConfig: string = ''
  const normalGoal: string = 'normal-build-goal'
  expect((): void => { launchActualAi(`Pairing ID: ${valid.pairingId}.`, '/tmp/unused', valid, {
    resolveGoal: (): string => normalGoal,
    reserve: (): void => undefined,
    readConfig: (): string => '{"mcp":{"laravel":{"enabled":true}}}',
    loadProfile: (): { config: string; goal: string } => ({ config: 'orchestrator', goal: normalGoal }),
    loadNormalProfile: (config: string): { config: string; goal: string } => { loadedConfig = config; return { config: 'normal', goal: normalGoal } },
    spawnProcess: ((_: string, args: string[]): never => { spawnArgs = args; throw new Error('stop before real spawn') }) as unknown as ActualAiLaunchDependencies['spawnProcess'],
  }, { agent: 'build', goal: normalGoal, normalAgent: true }) }).toThrow('stop before real spawn')
  expect(loadedConfig).toContain('laravel')
  expect(spawnArgs).toEqual(['run', '--agent', 'build', '--format', 'json', `Pairing ID: ${valid.pairingId}.`])
})

test('approval observer plans one full import exactly once', (): void => {
  const approved: Set<string> = new Set()
  const events: Array<Record<string, unknown>> = [
    { tool: 'filament-theme-builder_local_theme_import_preview', status: 'pending', operationId: 'full-import' },
    { tool: 'filament-theme-builder_local_theme_import_preview', status: 'pending', operationId: 'full-import' },
    { tool: 'filament-theme-builder_local_theme_operation_status', status: 'approved', operationId: 'full-import' },
  ]
  expect(pendingActualAiApprovalIds(events, approved)).toEqual([])
  approved.add('full-import')
  expect(pendingActualAiApprovalIds(events, approved)).toEqual([])
})

test('approval observer correlates operation IDs from plugin call IDs and ignores approved status terminals', (): void => {
  const events: Array<Record<string, unknown>> = [
    { phase: 'tool_call', tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', callId: 'call-set', args: { action: 'set' } },
    { phase: 'tool', tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', callId: 'call-set', operationId: 'set-from-call' },
    { phase: 'tool_call', tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', callId: 'call-read', args: { action: 'read' } },
  ]
  expect(pendingActualAiApprovalIds(events, new Set())).toEqual(['set-from-call'])
  expect(pendingActualAiApprovalIds([...events, { phase: 'tool', tool: 'filament-theme-builder_local_theme_operation_status', status: 'approved', callId: 'call-set', operationId: 'set-from-call' }], new Set())).toEqual([])
})

test('approval observer excludes read and discover calls when action exists only on before call events', (): void => {
  const events: Array<Record<string, unknown>> = [
    { phase: 'tool_call', tool: 'filament-theme-builder_local_theme_token_operation', callId: 'call-read', args: { action: 'read' } },
    { phase: 'tool', tool: 'filament-theme-builder_local_theme_token_operation', callId: 'call-read', operationId: 'read-result' },
    { phase: 'tool_call', tool: 'filament-theme-builder_local_theme_token_operation', callId: 'call-discover', args: { action: 'discover' } },
    { phase: 'tool', tool: 'filament-theme-builder_local_theme_token_operation', callId: 'call-discover', operationId: 'discover-result' },
  ]
  expect(pendingActualAiApprovalIds(events, new Set())).toEqual([])
})

test('approval observer plans multiple typed operations without including discovery or reads', (): void => {
  const events: Array<Record<string, unknown>> = [
    { phase: 'tool_call', tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: 'set-primary', args: { action: 'set' } },
    { phase: 'tool_call', tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: 'set-radius', args: { action: 'set' } },
    { tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: 'set-primary' },
    { phase: 'tool_call', tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: 'read-only', args: { action: 'read' } },
    { tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: 'read-only' },
    { tool: 'filament-theme-builder_local_theme_operation_status', status: 'approved', operationId: 'read-only' },
    { phase: 'tool_call', tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', args: { action: 'set' } },
  ]
  expect(pendingActualAiApprovalIds(events, new Set())).toEqual(['set-primary', 'set-radius'])
})

test('approval observer excludes rejected operations before and during a dialog, and keeps sequential approvals independent', (): void => {
  const approved: Set<string> = new Set()
  const beforeDialog: Array<Record<string, unknown>> = [{ tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: 'first', args: { action: 'set' } }, { tool: 'filament-theme-builder_local_theme_operation_status', status: 'rejected', operationId: 'first' }, { tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: 'second', args: { action: 'set' } }]
  expect(pendingActualAiApprovalIds(beforeDialog, approved)).toEqual(['second'])
  approved.add('second')
  const sequential: Array<Record<string, unknown>> = [...beforeDialog, { tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: 'third', args: { action: 'set' } }]
  expect(pendingActualAiApprovalIds(sequential, approved)).toEqual(['third'])
  const duringDialog: Array<Record<string, unknown>> = [...sequential, { tool: 'filament-theme-builder_local_theme_operation_status', status: 'rejected', operationId: 'third' }]
  expect(pendingActualAiApprovalIds(duringDialog, approved)).toEqual([])
})

test('approval observer reports pending work when the AI exits before browser approval', (): void => {
  const events: Array<Record<string, unknown>> = [{ tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: 'exit-pending', args: { action: 'set' } }]
  expect(pendingActualAiApprovalIds(events, new Set())).toEqual(['exit-pending'])
})

test('approval loop correlates the visible dialog operation, handles rejection and approved status events, and never approves twice', async ({ page }: { page: Page }): Promise<void> => {
  const directory: string = mkdtempSync(join(tmpdir(), 'ftb-approval-loop-'))
  let exitCode: number | null = null
  try {
    const operationIds: string[] = ['rejected-before', 'visible-operation', 'replacement-operation']
    const events: Array<Record<string, unknown>> = [
      { tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: operationIds[0], args: { action: 'set' } },
      { tool: 'filament-theme-builder_local_theme_operation_status', status: 'rejected', operationId: operationIds[0] },
      { tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: operationIds[1], args: { action: 'set' } },
      { tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: operationIds[1], args: { action: 'set' } },
      { tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: operationIds[2], args: { action: 'set' } },
      { tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: 'read-only', args: { action: 'read' } },
      { tool: 'filament-theme-builder_local_theme_token_operation', status: 'pending', operationId: 'discover-only', args: { action: 'discover' } },
    ]
    const phasePath: string = join(directory, 'phases.ndjson')
    writeFileSync(phasePath, `${events.map((event: Record<string, unknown>): string => JSON.stringify(event)).join('\n')}\n`)
    expect(pendingActualAiApprovalIds(events, new Set(['visible-operation']))).toEqual(['replacement-operation'])
    await page.setContent('<dialog open role="dialog" aria-label="Import preview" data-operation-id="visible-operation"><button>Confirm import</button></dialog>')
    await page.evaluate((): void => { (globalThis as { __clicks?: number }).__clicks = 0; const button: HTMLElement = document.querySelector('[role="dialog"] button')!; button.addEventListener('click', (): void => { const scope: { __clicks?: number } = globalThis as { __clicks?: number }; scope.__clicks = (scope.__clicks ?? 0) + 1; document.querySelector('[role="dialog"]')!.setAttribute('data-operation-id', scope.__clicks === 1 ? 'replacement-operation' : 'completed-operation') }) })
    const ai: { child: { readonly exitCode: number | null }; phasePath: string; output: () => string } = { child: { get exitCode(): number | null { return exitCode } }, phasePath, output: (): string => '' }
    const result: ActualAiApprovalLoopResult = await runActualAiApprovalLoop(page, ai, { deadlineMs: 2_000, pollIntervalMs: 10, readDialogOperationId: async (): Promise<string | null> => { const operationId: string | null = await page.getByRole('dialog', { name: 'Import preview', exact: true }).getAttribute('data-operation-id'); const clicks: number = await page.evaluate((): number => Number((globalThis as { __clicks?: number }).__clicks ?? 0)); if (clicks >= 2) { writeFileSync(phasePath, [...events, ...operationIds.slice(1).map((id: string): Record<string, unknown> => ({ tool: 'filament-theme-builder_local_theme_operation_status', status: 'approved', operationId: id }))].map((event: Record<string, unknown>): string => JSON.stringify(event)).join('\n')); exitCode = 0 }; return operationId } })
    const clicks: number = await page.evaluate((): number => Number((globalThis as { __clicks?: number }).__clicks ?? 0))
    expect(result.approvedOperationIds).toEqual(['visible-operation', 'replacement-operation'])
    expect(result.approvedOperationIds).toHaveLength(new Set(result.approvedOperationIds).size)
    expect(clicks).toBe(2)
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('approval loop fails before clicking when the AI exits with a still-pending visible operation', async ({ page }: { page: Page }): Promise<void> => {
  const directory: string = mkdtempSync(join(tmpdir(), 'ftb-approval-exit-'))
  try {
    const phasePath: string = join(directory, 'phases.ndjson')
    writeFileSync(phasePath, `${JSON.stringify({ tool: 'filament-theme-builder_local_theme_import_preview', status: 'pending', operationId: 'exit-pending' })}\n`)
    await page.setContent('<dialog open role="dialog" aria-label="Import preview" data-operation-id="exit-pending"><button>Confirm import</button></dialog>')
    const ai: { child: { exitCode: number | null }; phasePath: string; output: () => string } = { child: { exitCode: 0 }, phasePath, output: (): string => '' }
    await expect(runActualAiApprovalLoop(page, ai, { deadlineMs: 500, pollIntervalMs: 10, readDialogOperationId: async (): Promise<string | null> => 'exit-pending' })).rejects.toThrow('actual_ai_exit_with_pending_approval')
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('a confirmation click is not approval when the model exits before a terminal result', async ({ page }: { page: Page }): Promise<void> => {
  const directory: string = mkdtempSync(join(tmpdir(), 'ftb-confirm-pending-'))
  let exitCode: number | null = null
  let clicks: number = 0
  try {
    const phasePath: string = join(directory, 'phases.ndjson')
    writeFileSync(phasePath, `${JSON.stringify({ tool: 'filament-theme-builder_local_theme_import_preview', status: 'pending', operationId: 'clicked-pending' })}\n`)
    await page.exposeFunction('recordPendingClick', (): void => { clicks += 1; exitCode = 0 })
    await page.setContent('<dialog open role="dialog" aria-label="Import preview" data-operation-id="clicked-pending"><button onclick="window.recordPendingClick()">Confirm import</button></dialog>')
    const ai: { child: { readonly exitCode: number | null }; phasePath: string; output: () => string } = { child: { get exitCode(): number | null { return exitCode } }, phasePath, output: (): string => '' }
    await expect(runActualAiApprovalLoop(page, ai, { deadlineMs: 1_000, pollIntervalMs: 10 })).rejects.toThrow('actual_ai_exit_with_pending_approval:clicked-pending')
    expect(clicks).toBe(1)
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('confirmation CSRF dialog errors fail promptly without replaying or leaking alert text', async ({ page }: { page: Page }): Promise<void> => {
  const directory: string = mkdtempSync(join(tmpdir(), 'ftb-confirm-csrf-'))
  try {
    const phasePath: string = join(directory, 'phases.ndjson')
    writeFileSync(phasePath, `${JSON.stringify({ tool: 'filament-theme-builder_local_theme_import_preview', status: 'pending', operationId: 'csrf-failed' })}\n`)
    await page.setContent('<dialog open role="dialog" aria-label="Import preview" data-operation-id="csrf-failed"><button>Confirm import</button><p role="alert" hidden></p></dialog>')
    await page.evaluate((): void => {
      const button: HTMLButtonElement = document.querySelector('button')!
      button.addEventListener('click', (): void => { button.dataset.clicks = String(Number(button.dataset.clicks ?? '0') + 1); const alert: HTMLElement = document.querySelector('[role="alert"]')!; alert.hidden = false; alert.textContent = 'Relay authorization failed. csrf_invalid token=not-for-diagnostics' })
    })
    const ai: { child: { exitCode: number | null }; phasePath: string; output: () => string } = { child: { exitCode: null }, phasePath, output: (): string => '' }
    await expect(runActualAiApprovalLoop(page, ai, { deadlineMs: 2_000, pollIntervalMs: 10 })).rejects.toThrow('actual_ai_confirmation_failed:csrf-failed')
    await expect(page.getByRole('button', { name: 'Confirm import' })).toHaveAttribute('data-clicks', '1')
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('approval loop does not click a dialog whose operation was rejected while visible', async ({ page }: { page: Page }): Promise<void> => {
  const directory: string = mkdtempSync(join(tmpdir(), 'ftb-approval-rejected-visible-'))
  try {
    const phasePath: string = join(directory, 'phases.ndjson')
    writeFileSync(phasePath, `${JSON.stringify({ tool: 'filament-theme-builder_local_theme_import_preview', status: 'pending', operationId: 'rejected-visible' })}\n${JSON.stringify({ tool: 'filament-theme-builder_local_theme_operation_status', status: 'rejected', operationId: 'rejected-visible' })}\n`)
    await page.setContent('<dialog open role="dialog" aria-label="Import preview" data-operation-id="rejected-visible"><button>Confirm import</button></dialog>')
    const ai: { child: { exitCode: number | null }; phasePath: string; output: () => string } = { child: { exitCode: 0 }, phasePath, output: (): string => '' }
    const result: ActualAiApprovalLoopResult = await runActualAiApprovalLoop(page, ai, { deadlineMs: 500, pollIntervalMs: 10, readDialogOperationId: async (): Promise<string | null> => 'rejected-visible' })
    expect(result.approvedOperationIds).toEqual([])
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('approval loop reobserves a disabled button and exits quickly after rejection without clicking', async ({ page }: { page: Page }): Promise<void> => {
  const directory: string = mkdtempSync(join(tmpdir(), 'ftb-approval-disabled-reject-'))
  let exitCode: number | null = null
  try {
    const phasePath: string = join(directory, 'phases.ndjson')
    writeFileSync(phasePath, `${JSON.stringify({ tool: 'filament-theme-builder_local_theme_import_preview', status: 'pending', operationId: 'disabled-reject' })}\n`)
    await page.setContent('<dialog open role="dialog" aria-label="Import preview" data-operation-id="disabled-reject"><button disabled>Confirm import</button></dialog>')
    const ai: { child: { readonly exitCode: number | null }; phasePath: string; output: () => string } = { child: { get exitCode(): number | null { return exitCode } }, phasePath, output: (): string => '' }
    const started: number = Date.now()
    const running: Promise<ActualAiApprovalLoopResult> = runActualAiApprovalLoop(page, ai, { deadlineMs: 1_000, pollIntervalMs: 20, readDialogOperationId: async (): Promise<string | null> => 'disabled-reject' })
    await new Promise<void>((resolveDelay: () => void): void => { setTimeout(resolveDelay, 60) })
    writeFileSync(phasePath, `${JSON.stringify({ tool: 'filament-theme-builder_local_theme_import_preview', status: 'pending', operationId: 'disabled-reject' })}\n${JSON.stringify({ tool: 'filament-theme-builder_local_theme_operation_status', status: 'rejected', operationId: 'disabled-reject' })}\n`)
    exitCode = 0
    const result: ActualAiApprovalLoopResult = await running
    expect(Date.now() - started).toBeLessThan(500)
    expect(result.approvedOperationIds).toEqual([])
    expect(result.rejectedOperationIds).toEqual(['disabled-reject'])
    expect(await page.getByRole('button', { name: 'Confirm import' }).isEnabled()).toBe(false)
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('failure sanitizer removes query, JSON, escaped JSON, and bearer/header secrets while bounding output', (): void => {
  const value: string = sanitizeFailureValue('https://local.test/?token=query-secret&x=1 {"token":"json-secret"} {\\"csrf\\":\\"escaped-secret\\"} Authorization: Bearer header-secret')
  expect(value).not.toContain('query-secret')
  expect(value).not.toContain('json-secret')
  expect(value).not.toContain('escaped-secret')
  expect(value).not.toContain('header-secret')
  expect(value.length).toBeLessThanOrEqual(500)
})

test('structured transcript tail preserves failure fields from a long JSON line while bounding noise', (): void => {
  const tail: string[] = sanitizeTranscriptTail(JSON.stringify({ noise: 'x'.repeat(10_000), status: 'failed', error_category: 'operation_failed', operation_id: 'op-1', token: 'secret' }))
  expect(tail).toHaveLength(1)
  expect(tail[0]).toContain('"status":"failed"')
  expect(tail[0]).toContain('"error_category":"operation_failed"')
  expect(tail[0]).toContain('"operation_id":"op-1"')
  expect(tail[0]).not.toContain('secret')
  expect(tail[0]!.length).toBeLessThanOrEqual(2_000)
})

test('structured sanitizer omits deep values and redacts credential-shaped object keys', (): void => {
  const deep: Record<string, unknown> = { level: { next: { next: { next: { next: { token: 'deep-secret' } } } } }, token: 'object-secret' }
  const tail: string = sanitizeTranscriptTail(JSON.stringify({ mutation_result: deep }))[0] ?? ''
  expect(tail).toContain('[omitted:depth]')
  expect(tail).toContain('[redacted]')
  expect(tail).not.toContain('deep-secret')
  expect(tail).not.toContain('object-secret')
})

test('preflight reads bound DOM state and rejects a differing DOM pairing before launch', async ({ page }: { page: Page }): Promise<void> => {
  const pairingId: string = 'b'.repeat(64)
  await page.goto(builderBaseUrl)
  await page.evaluate((): void => { document.body.innerHTML = '<div data-testid="pairing-id">wrong</div><button aria-label="Dark mode" aria-pressed="false"></button><div role="status">Local client connected.</div>' })
  await page.evaluate((themeId: string): void => { sessionStorage.setItem('ftb-theme-active', themeId); localStorage.setItem(`ftb-theme:${themeId}`, '{"schemaVersion":10}') }, 'theme-1')
  await expect(readActualAiPreflight(page, pairingId)).rejects.toThrow('actual_ai_preflight_pairing_id_mismatch')
  await page.getByTestId('pairing-id').evaluate((element: HTMLElement, value: string): void => { element.textContent = value }, pairingId)
  const preflight: ActualAiPreflightInput = await readActualAiPreflight(page, pairingId)
  expect(preflight).toMatchObject({ pairingId, confirmation: 'approved', pairingContext: 'bound', activeThemeId: 'theme-1' })
})

test('sanitized JSON artifact survives a screenshot failure', async ({ page }: { page: Page }): Promise<void> => {
  const directory: string = mkdtempSync(join(tmpdir(), 'ftb-failure-artifact-'))
  try {
    await page.setContent('<main>failure</main>')
    const failingPage: { screenshot: () => Promise<void> } = { screenshot: async (): Promise<void> => { throw new Error('screenshot unavailable') } }
    await captureSanitizedFailure(failingPage as unknown as Page, directory, { phase: 'test', status: 'failed', reason: '?cookie=secret', timingMs: 1, errors: [], networkEvents: ['GET /not-relay secret', 'GET /local-theme/relay/pairings/x?token=secret'], transcriptTail: ['old token=old-secret', 'new token=secret'], relayTraffic: ['old relay', 'new /local-theme/relay?token=secret'] })
    expect(existsSync(join(directory, 'failure.json'))).toBe(true)
    const artifact: string = readFileSync(join(directory, 'failure.json'), 'utf8')
    expect(artifact).not.toContain('secret')
    expect(artifact).toContain('new [redacted]')
    expect(artifact).not.toContain('old relay')
  } finally { rmSync(directory, { recursive: true, force: true }) }
})
