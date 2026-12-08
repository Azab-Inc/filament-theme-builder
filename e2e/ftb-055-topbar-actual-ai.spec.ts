import { expect, test, type Browser, type Frame, type Locator, type Page, type Request, type Response } from '@playwright/test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import { awaitAiPhase, captureSanitizedFailure, finishActualAi, launchActualAi, readActualAiPhaseEvents, readActualAiPreflight, runActualAiApprovalLoop, sanitizeTranscriptTail, summarizeActualAiOutput, writeActualAiEvidence, type ActualAiApprovalLoopResult, type ActualAiPreflightInput } from './support/actual-ai-client'

test.skip(process.env.FTB_RUN_ACTUAL_AI !== '1', 'Explicit actual-AI verification only; consumes model quota.')

const topbarGoal: string = 'Use the native Filament Theme Builder MCP tools to discover the panel topbar capability, hide the Filament host topbar with an explicit false value, read it back, then reset it to inherited; the test handles browser approvals and verifies the builder state.'

type TopbarRecorderWindow = Window & { __ftbTopbarValues?: string[] }

test('actual Build agent hides and restores the Filament host topbar through confirmed MCP tools', async ({ browser }: { browser: Browser }): Promise<void> => {
  test.setTimeout(600_000)
  const runDirectory: string = mkdtempSync(resolve('.git/ftb-actual-topbar-'))
  mkdirSync(resolve('docs/verification/ftb-055'), { recursive: true })
  const page: Page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
  let ai: ReturnType<typeof launchActualAi> | undefined
  const networkEvents: string[] = []
  page.on('response', (response: Response): void => { networkEvents.push(`${response.request().method()} ${new URL(response.url()).pathname} ${response.status()}`) })
  page.on('requestfailed', (request: Request): void => { networkEvents.push(`${request.method()} ${new URL(request.url()).pathname} failed ${request.failure()?.errorText ?? 'unknown'}`) })
  const startedAt: number = Date.now()
  try {
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    await page.getByRole('tab', { name: 'Branding', exact: true }).click()
    const topbar: Locator = page.getByLabel('Filament topbar visibility', { exact: true })
    await expect(topbar).toHaveValue('inherit')
    const runtime: () => Frame | undefined = (): Frame | undefined => page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
    await expect.poll((): string => runtime()?.url() ?? '').toContain('/demo/admin')
    const initialTopbarCount: number = await runtime()!.locator('.fi-topbar').count()
    await page.evaluate((): void => {
      const recorder: TopbarRecorderWindow = window as TopbarRecorderWindow
      recorder.__ftbTopbarValues = []
      const record: () => void = (): void => {
        const select: HTMLSelectElement | null = document.querySelector<HTMLSelectElement>('#brand-topbar')
        const value: string | undefined = select?.value
        if (value && value !== recorder.__ftbTopbarValues?.[recorder.__ftbTopbarValues.length - 1]) recorder.__ftbTopbarValues?.push(value)
      }
      record()
      window.setInterval(record, 50)
    })
    await page.getByLabel('Theme tools', { exact: true }).click()
    await page.getByRole('button', { name: 'Pair local client' }).click()
    const pairingId: string = (await page.getByTestId('pairing-id').textContent())?.trim() ?? ''
    expect(pairingId).toMatch(/^[a-f0-9]{64}$/)
    const preflight: ActualAiPreflightInput = await readActualAiPreflight(page, pairingId)
    const prompt: string = `Pairing ID: ${pairingId}.

Use only the native filament-theme-builder MCP tools, in this exact order, and nothing else:
1. Call filament-theme-builder_local_theme_pair with the pairing ID and wait until it is approved.
2. Call filament-theme-builder_local_theme_token_operation with action "discover" and confirm the panel-branding topbar target is available.
3. Call filament-theme-builder_local_theme_token_operation with action "set", target {"kind":"panel-branding","setting":"topbar"}, value false. Reuse the returned operation_id and wait for approval.
4. Call filament-theme-builder_local_theme_token_operation with action "read" for the same target and confirm the effective value is false.
5. Call filament-theme-builder_local_theme_token_operation with action "reset" and target {"kind":"panel-branding","setting":"topbar"}. Reuse the returned operation_id and wait for approval.
6. Report only the operation results you observed. Do not edit files, run shell commands, create themes, or change any other setting.`
      ai = launchActualAi(prompt, runDirectory, preflight, undefined, { agent: 'build', goal: topbarGoal, normalAgent: true, scenarioId: 'ftb-055-topbar-visibility', criterion: 'topbar-hide-and-reset' })
    const pendingPair: Record<string, unknown> = await awaitAiPhase(ai, (event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_pair' && event.status === 'pending')
    expect(pendingPair.pairingId).toBe(pairingId)
    const approvalResponse: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().endsWith(`/pairings/${pairingId}/approve`))
    await page.getByRole('button', { name: 'Approve pairing' }).click()
    expect((await approvalResponse).status()).toBe(200)
    await expect(page.getByRole('status').filter({ hasText: 'Local client connected.' })).toBeVisible({ timeout: 30_000 })
    await awaitAiPhase(ai, (event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_pair' && event.status === 'approved')
    const approvalResult: ActualAiApprovalLoopResult = await runActualAiApprovalLoop(page, ai, { deadlineMs: 300_000 })
    await finishActualAi(ai)
    expect(approvalResult.approvedOperationIds.length).toBeGreaterThanOrEqual(2)

    const phaseEvents: Record<string, unknown>[] = readActualAiPhaseEvents(ai.phasePath)
    const tokenCalls: Record<string, unknown>[] = phaseEvents.filter((event: Record<string, unknown>): boolean => event.phase === 'tool_call' && event.tool === 'filament-theme-builder_local_theme_token_operation')
    const actions: unknown[] = tokenCalls.map((event: Record<string, unknown>): unknown => (event.args as Record<string, unknown> | undefined)?.action)
    expect(actions).toEqual(expect.arrayContaining(['discover', 'set', 'read', 'reset']))
    expect(tokenCalls.some((event: Record<string, unknown>): boolean => {
      const args: Record<string, unknown> = (event.args as Record<string, unknown> | undefined) ?? {}
      return args.action === 'set' && args.value === false
    })).toBe(true)
    const mutationResults: Array<Record<string, unknown>> = phaseEvents.map((event: Record<string, unknown>): Record<string, unknown> | undefined => event.mutationResult as Record<string, unknown> | undefined).filter((result: Record<string, unknown> | undefined): result is Record<string, unknown> => result !== undefined)
    expect(mutationResults.some((result: Record<string, unknown>): boolean => result.ok === true && result.persisted === true)).toBe(true)

    await expect(topbar).toHaveValue('inherit')
    const observedValues: string[] = await page.evaluate((): string[] => (window as TopbarRecorderWindow).__ftbTopbarValues ?? [])
    expect(observedValues).toContain('disabled')
    const persistedTopbar: unknown = await page.evaluate((): unknown => {
      const activeId: string = sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? ''
      const state: { branding?: { topbar?: unknown } } = JSON.parse(localStorage.getItem(`ftb-theme:${activeId}`) ?? '{}') as { branding?: { topbar?: unknown } }
      return state.branding?.topbar
    })
    expect(persistedTopbar).toBeNull()
    const finalTopbarCount: number = await runtime()!.locator('.fi-topbar').count()
    expect(finalTopbarCount).toBe(initialTopbarCount)

    const runEvidence: Record<string, unknown> = { agent: 'build', goal: topbarGoal, selectedModel: process.env.FTB_MCP_TEST_MODEL ?? 'workspace-default', approvedOperationIds: approvalResult.approvedOperationIds.map((id: string): string => id.slice(0, 12)), actions, observedValues, initialTopbarCount, finalTopbarCount, modelSession: summarizeActualAiOutput(ai.output()), mutationResults: mutationResults.map((result: Record<string, unknown>): Record<string, unknown> => ({ ok: result.ok, persisted: result.persisted, previewStatus: result.previewStatus, observed: result.observed, applied: result.applied, skipped: result.skipped })) }
    writeActualAiEvidence(runDirectory, runEvidence)
  } catch (error: unknown) {
    if (ai) writeFileSync(resolve(runDirectory, 'child-output.redacted.json'), `${JSON.stringify({ transcriptTail: sanitizeTranscriptTail(ai.output()) }, null, 2)}\n`, { mode: 0o600 })
    try { await captureSanitizedFailure(page, runDirectory, { phase: 'actual-topbar', status: ai?.child.exitCode === 0 ? 'assertion-failure' : 'launcher-or-tool-failure', reason: error instanceof Error ? error.message : 'unknown failure', timingMs: Date.now() - startedAt, errors: [error instanceof Error ? error.message : 'unknown failure'], networkEvents, transcriptTail: ai?.output().split('\n'), relayTraffic: networkEvents }) } catch { /* Preserve the original assertion or launcher error. */ }
    throw error
  } finally {
    if (ai?.child.exitCode === null) ai.child.kill('SIGTERM')
    await page.close()
  }
})
