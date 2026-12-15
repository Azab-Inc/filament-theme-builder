import { expect, test, type Browser, type Frame, type Locator, type Page, type Response } from '@playwright/test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { builderBaseUrl, composeBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import {
  awaitAiPhase,
  captureSanitizedFailure,
  finishActualAi,
  launchActualAi,
  readActualAiPhaseEvents,
  readActualAiPreflight,
  runActualAiApprovalLoop,
  sanitizeTranscriptTail,
  summarizeActualAiOutput,
  writeActualAiEvidence,
  type ActualAiApprovalLoopResult,
  type ActualAiPreflightInput,
} from './support/actual-ai-client'

test.skip(process.env.FTB_RUN_ACTUAL_AI !== '1', 'Explicit actual-AI verification only; consumes model quota.')

type TextOverride = {
  targetId: string
  controlId: string
  scope: string
  value?: string
  darkValue?: string
}

const goal: string = 'Use the native Filament Theme Builder MCP tools to discover a text-color target, set independent light and dark values with browser confirmation, read them back, and reset the dark override.'

test('actual selected model sets, reads, and resets a text-color target through confirmed MCP tools', async ({ browser }: { browser: Browser }): Promise<void> => {
  test.setTimeout(600_000)
  const runDirectory: string = mkdtempSync(resolve('.git/ftb-actual-text-'))
  const evidenceDirectory: string = resolve('docs/verification/ftb-056')
  mkdirSync(evidenceDirectory, { recursive: true })
  const page: Page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
  let ai: ReturnType<typeof launchActualAi> | undefined
  const startedAt: number = Date.now()
  try {
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    await page.getByLabel('Theme tools', { exact: true }).click()
    await page.getByRole('button', { name: 'Pair local client' }).click()
    const pairingId: string = (await page.getByTestId('pairing-id').textContent())?.trim() ?? ''
    expect(pairingId).toMatch(/^[a-f0-9]{64}$/)
    const preflight: ActualAiPreflightInput = await readActualAiPreflight(page, pairingId)
    const prompt: string = `Pairing ID: ${pairingId}.

Use only the native filament-theme-builder MCP tools, in this exact order:
1. Call filament-theme-builder_local_theme_pair with the pairing ID and wait until approved.
2. Call filament-theme-builder_local_theme_token_operation with action "discover" for target {"kind":"semantic","targetId":"form.control.text","controlId":"color","scope":"global"} and confirm the target is available.
3. Call the same tool with action "set", the same target, mode "light", and value "#be123c". Reuse the returned operation_id and wait for browser approval.
4. Call the same tool with action "set", the same target, mode "dark", and value "#2563eb". Reuse the returned operation_id and wait for browser approval.
5. Call the same tool with action "read" for the same target in light mode and dark mode; report the effective values.
6. Call the same tool with action "reset" for the same target in dark mode. Reuse the returned operation_id and wait for browser approval.
7. Report only the observed operation results. Do not edit files, run shell commands, create themes, or change any other setting.`
    ai = launchActualAi(prompt, runDirectory, preflight, undefined, { agent: 'build', goal, normalAgent: true, scenarioId: 'ftb-056-text-color', criterion: 'set-read-reset-text-color' })
    const pendingPair: Record<string, unknown> = await awaitAiPhase(ai, (event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_pair' && event.status === 'pending')
    expect(pendingPair.pairingId).toBe(pairingId)
    const approvalResponse: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().endsWith(`/pairings/${pairingId}/approve`))
    await page.getByRole('button', { name: 'Approve pairing' }).click()
    expect((await approvalResponse).status()).toBe(200)
    await expect(page.getByRole('status').filter({ hasText: 'Local client connected.' })).toBeVisible({ timeout: 30_000 })
    await awaitAiPhase(ai, (event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_pair' && event.status === 'approved')
    const approvalResult: ActualAiApprovalLoopResult = await runActualAiApprovalLoop(page, ai, { deadlineMs: 300_000 })
    await finishActualAi(ai)
    expect(approvalResult.approvedOperationIds.length).toBeGreaterThanOrEqual(3)

    const phaseEvents: Record<string, unknown>[] = readActualAiPhaseEvents(ai.phasePath)
    const tokenCalls: Record<string, unknown>[] = phaseEvents.filter((event: Record<string, unknown>): boolean => event.phase === 'tool_call' && event.tool === 'filament-theme-builder_local_theme_token_operation')
    const actions: unknown[] = tokenCalls.map((event: Record<string, unknown>): unknown => (event.args as Record<string, unknown> | undefined)?.action)
    expect(actions).toEqual(expect.arrayContaining(['discover', 'set', 'read', 'reset']))
    expect(tokenCalls.some((event: Record<string, unknown>): boolean => {
      const args: Record<string, unknown> = (event.args as Record<string, unknown> | undefined) ?? {}
      return args.action === 'set' && args.mode === 'light' && args.value === '#be123c'
    })).toBe(true)
    expect(tokenCalls.some((event: Record<string, unknown>): boolean => {
      const args: Record<string, unknown> = (event.args as Record<string, unknown> | undefined) ?? {}
      return args.action === 'set' && args.mode === 'dark' && args.value === '#2563eb'
    })).toBe(true)

    const overrides: TextOverride[] = await page.evaluate((): TextOverride[] => {
      const activeId: string = sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? ''
      const state: { overrides?: TextOverride[] } = JSON.parse(localStorage.getItem(`ftb-theme:${activeId}`) ?? '{}') as { overrides?: TextOverride[] }
      return state.overrides ?? []
    })
    const textOverride: TextOverride | undefined = overrides.find((override: TextOverride): boolean => override.targetId === 'form.control.text' && override.controlId === 'color' && override.scope === 'global')
    expect(textOverride?.value).toBe('#be123c')
    expect(textOverride?.darkValue).toBeUndefined()

    const frame: Frame | undefined = page.frames().find((candidate: Frame): boolean => candidate.url().includes('/demo/admin'))
    expect(frame).toBeDefined()
    await frame!.goto(`${composeBaseUrl}/demo/admin/forms-showcase`, { waitUntil: 'networkidle' })
    const textInput: Locator = frame!.locator('.fi-fo-text-input .fi-input').first()
    await expect(textInput).toBeVisible({ timeout: 30_000 })
    await expect.poll((): Promise<string> => textInput.evaluate((element: HTMLInputElement): string => getComputedStyle(element).color)).toMatch(/190, 18, 60/)

    const runEvidence: Record<string, unknown> = {
      pairings: approvalResult.approvedOperationIds.length,
      actions,
      selectedModel: process.env.FTB_MCP_TEST_MODEL ?? 'workspace-default',
      persistedOverride: textOverride,
      modelSession: summarizeActualAiOutput(ai.output()),
    }
    writeActualAiEvidence(runDirectory, runEvidence)
    writeFileSync(resolve(evidenceDirectory, 'actual-ai-evidence.json'), `${JSON.stringify(runEvidence, null, 2)}\n`, { mode: 0o600 })
    await page.screenshot({ path: resolve(evidenceDirectory, 'actual-ai-text-color.png') })
  } catch (error: unknown) {
    if (ai) writeFileSync(resolve(runDirectory, 'child-output.redacted.json'), `${JSON.stringify({ transcriptTail: sanitizeTranscriptTail(ai.output()) }, null, 2)}\n`, { mode: 0o600 })
    try {
      await captureSanitizedFailure(page, runDirectory, {
        phase: 'actual-text-color',
        status: ai?.child.exitCode === 0 ? 'assertion-failure' : 'launcher-or-tool-failure',
        reason: error instanceof Error ? error.message : 'unknown failure',
        timingMs: Date.now() - startedAt,
        errors: [error instanceof Error ? error.message : 'unknown failure'],
        networkEvents: [],
        transcriptTail: ai?.output().split('\n'),
      })
    } catch {
      /* Preserve the original failure. */
    }
    throw error
  } finally {
    if (ai && ai.child.exitCode === null) ai.child.kill('SIGTERM')
    await page.close()
  }
})
