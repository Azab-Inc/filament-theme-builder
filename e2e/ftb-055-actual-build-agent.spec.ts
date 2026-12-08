import { expect, test, type Browser, type Locator, type Page, type Request, type Response } from '@playwright/test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import { assertExistingThemeAcceptance, awaitAiPhase, captureSanitizedFailure, finishActualAi, launchActualAi, readActualAiPhaseEvents, readActualAiPreflight, runActualAiApprovalLoop, sanitizeTranscriptTail, summarizeActualAiOutput, writeActualAiEvidence, type ActualAiApprovalLoopResult, type ActualAiLaunchOptions, type ActualAiPreflightInput } from './support/actual-ai-client'
import type { StdioMcpClient } from './support/stdio-mcp-client.model'
import { composeLocalThemeCommand, startStdioMcpClient } from './support/stdio-mcp-client'
import { pairLocalClient, resultStatus, waitForOperation } from './support/density-mcp'

test.skip(process.env.FTB_RUN_ACTUAL_AI !== '1', 'Explicit actual-AI verification only; consumes model quota.')

const normalGoal: string = 'Edit the existing active theme with a precise dark color change while respecting a locked light value; the user reviews each browser proposal before confirmation, then verify persistence and rendering.'
const darkIdentity: string = 'foundation.palettes.primary.shades.500:dark'
const lockedLightIdentity: string = 'foundation.palettes.primary.shades.500:light'

async function prepareLockedDraft(page: Page, client: StdioMcpClient): Promise<{ themeId: string; lightBefore: string; darkBefore: string }> {
  await client.initialize()
  const pairingId: string = await pairLocalClient(page, client)
  const initialThemeId: string = await page.evaluate((): string => sessionStorage.getItem('ftb-theme-active') ?? '')
  await page.getByRole('button', { name: 'Manage themes' }).click().catch(async (): Promise<void> => { await page.getByLabel('Theme tools', { exact: true }).click(); await page.getByRole('button', { name: 'Manage themes' }).click() })
  const dialog: Locator = page.getByRole('dialog', { name: 'Manage themes' })
  await dialog.getByRole('button', { name: 'Create theme' }).click()
  const activeRow: Locator = page.locator('[data-local-theme-row][aria-current="true"]')
  await activeRow.getByRole('button', { name: /Rename/ }).click()
  const nameInput: Locator = page.getByRole('textbox', { name: 'Rename theme name' })
  await nameInput.fill('Existing Batch Draft')
  await nameInput.press('Enter')
   await expect(page.getByLabel('Active theme', { exact: true })).toHaveText('Existing Batch Draft')
  await dialog.getByRole('button', { name: 'Close theme manager' }).click()
  const themeId: string = await page.evaluate((): string => sessionStorage.getItem('ftb-theme-active') ?? '')
  expect(themeId).not.toBe(initialThemeId)
  expect(themeId).not.toBe('')
  await page.getByRole('button', { name: 'Save theme' }).click()
  const inventoryPending: Record<string, unknown> = resultStatus(await client.call('local_theme_lock_inventory', { pairing_id: pairingId, theme_id: themeId }))
  const inventoryResult: Record<string, unknown> = (await waitForOperation(client, String(inventoryPending.operation_id), 'approved')).result as Record<string, unknown>
  const inventory: Array<{ identity: string; value: unknown }> = inventoryResult.inventory as Array<{ identity: string; value: unknown }>
  const lightBefore: string = String(inventory.find(({ identity }: { identity: string }): boolean => identity === lockedLightIdentity)?.value ?? '')
  const darkBefore: string = String(inventory.find(({ identity }: { identity: string }): boolean => identity === darkIdentity)?.value ?? '')
  expect(lightBefore).toMatch(/^#[0-9a-f]{6}$/i)
  expect(darkBefore).toMatch(/^#[0-9a-f]{6}$/i)
  const lockPending: Record<string, unknown> = resultStatus(await client.call('local_theme_lock_preview', { pairing_id: pairingId, theme_id: themeId, revision: inventoryResult.revision, action: 'lock', changes: [{ identity: lockedLightIdentity }] }))
  await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Confirm import' }).click()
  const lockResult: Record<string, unknown> = await waitForOperation(client, String(lockPending.operation_id), 'approved')
  expect(lockResult.mutation_result).toMatchObject({ applied: [lockedLightIdentity], skipped: [] })
  await client.close()
  await page.reload()
  return { themeId, lightBefore, darkBefore }
}

test('actual Build agent uses async canonical tools with browser-owned confirmation', async ({ browser }: { browser: Browser }): Promise<void> => {
  test.setTimeout(600_000)
  const runDirectory: string = mkdtempSync(resolve('.git/ftb-actual-build-agent-'))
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
    const setupClient: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
    const prepared: { themeId: string; lightBefore: string; darkBefore: string } = await prepareLockedDraft(page, setupClient)
    await page.getByLabel('Theme tools', { exact: true }).click()
    await page.getByRole('button', { name: 'Pair local client' }).click()
    const pairingId: string = (await page.getByTestId('pairing-id').textContent())?.trim() ?? ''
    expect(pairingId).toMatch(/^[a-f0-9]{64}$/)
    const preflight: ActualAiPreflightInput = await readActualAiPreflight(page, pairingId)
    const baseline: Record<string, unknown> = await page.evaluate((): Record<string, unknown> => { const activeId: string = sessionStorage.getItem('ftb-theme-active') ?? ''; return JSON.parse(localStorage.getItem(`ftb-theme:${activeId}`) ?? '{}') as Record<string, unknown> })
    const prompt: string = `Please edit the currently active theme; do not create or duplicate a theme. The pairing code for this session is ${pairingId}. Set the dark primary 500 shade to #0ea5e9 and attempt to set the light primary 500 shade to #f97316. The light shade may be locked, so preserve it if the system reports it as locked and clearly report applied versus skipped values. If an input is rejected, use the returned actionable guidance to correct it and continue. I will review and approve each proposal in the browser. Verify the same theme identity, saved values, and light/dark appearance after reloading.`
    const options: ActualAiLaunchOptions = { agent: 'build', goal: normalGoal, normalAgent: true }
     ai = launchActualAi(prompt, runDirectory, preflight, undefined, { ...options, scenarioId: 'ftb-055-build-existing-theme', criterion: 'locked-light-dark-preservation' })
    const pendingPair: Record<string, unknown> = await awaitAiPhase(ai, (event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_pair' && event.status === 'pending')
    expect(pendingPair.pairingId).toBe(pairingId)
    const approvalRequest: Promise<Request> = page.waitForRequest((request: Request): boolean => request.url().endsWith(`/pairings/${pairingId}/approve`))
    const approvalResponse: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().endsWith(`/pairings/${pairingId}/approve`))
    await page.getByRole('button', { name: 'Approve pairing' }).click()
    expect((await approvalResponse).status()).toBe(200)
    expect((await approvalRequest).postDataJSON()).toMatchObject({ version: 1 })
    await expect(page.getByRole('status').filter({ hasText: 'Local client connected.' })).toBeVisible({ timeout: 30_000 })
    await awaitAiPhase(ai, (event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_pair' && event.status === 'approved')

    const expectedIdentities: string[] = [darkIdentity, lockedLightIdentity]
    const approvalResult: ActualAiApprovalLoopResult = await runActualAiApprovalLoop(page, ai)
    await finishActualAi(ai)
    expect(approvalResult.approvedOperationIds.length).toBeGreaterThan(0)
    expect(new Set(approvalResult.approvedOperationIds).size).toBe(approvalResult.approvedOperationIds.length)

    const phaseEvents: Record<string, unknown>[] = readActualAiPhaseEvents(ai.phasePath)
    const mutationResults: Array<Record<string, unknown>> = phaseEvents.map((event: Record<string, unknown>): Record<string, unknown> | null | undefined => event.mutationResult as Record<string, unknown> | null | undefined).filter((result: Record<string, unknown> | null | undefined): result is Record<string, unknown> => result !== null && result !== undefined)
    const baselineFoundations: Record<string, unknown> = baseline.foundations as Record<string, unknown>
    const baselinePalettes: Record<string, unknown> = baselineFoundations.palettes as Record<string, unknown>
    await assertExistingThemeAcceptance(page, phaseEvents, { themeId: prepared.themeId, lightBefore: prepared.lightBefore, darkIdentity, lockedLightIdentity, darkValue: '#0ea5e9', baselineSuccess: (baselinePalettes.success as unknown) })

     const runEvidence: Record<string, unknown> = { agent: 'build', goal: normalGoal, selectedModel: process.env.FTB_MCP_TEST_MODEL ?? 'workspace-default', approvedOperationIds: approvalResult.approvedOperationIds.map((id: string): string => id.slice(0, 12)), phaseTools: phaseEvents.map((event: Record<string, unknown>): unknown => event.tool).filter((tool: unknown): tool is string => typeof tool === 'string'), modelSession: summarizeActualAiOutput(ai.output()), expectedIdentities, mutationResults: mutationResults.map((result: Record<string, unknown>): Record<string, unknown> => ({ ok: result.ok, persisted: result.persisted, previewStatus: result.previewStatus, observed: result.observed, applied: result.applied, skipped: result.skipped, effectiveDiff: result.effectiveDiff })) }
     writeActualAiEvidence(runDirectory, runEvidence)
  } catch (error) {
    if (ai) writeFileSync(resolve(runDirectory, 'child-output.redacted.json'), `${JSON.stringify({ transcriptTail: sanitizeTranscriptTail(ai.output()) }, null, 2)}\n`, { mode: 0o600 })
    try { await captureSanitizedFailure(page, runDirectory, { phase: 'actual-build-agent', status: ai?.child.exitCode === 0 ? 'assertion-failure' : 'launcher-or-tool-failure', reason: error instanceof Error ? error.message : 'unknown failure', timingMs: Date.now() - startedAt, errors: [error instanceof Error ? error.message : 'unknown failure'], networkEvents, transcriptTail: ai?.output().split('\n'), relayTraffic: networkEvents }) } catch { /* Preserve the original assertion or launcher error. */ }
    throw error
  } finally {
    if (ai?.child.exitCode === null) ai.child.kill('SIGTERM')
    await page.close()
  }
})
