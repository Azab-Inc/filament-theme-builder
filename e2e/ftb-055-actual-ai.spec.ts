import { expect, test, type Browser, type Frame, type Locator, type Page, type Request, type Response } from '@playwright/test'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { resolve } from 'node:path'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import { assertActualAiEndState, launchActualAi, awaitAiPhase, captureSanitizedFailure, finishActualAi, readActualAiPreflight, savePromptEvidence, writeActualAiEvidence } from './support/actual-ai-client'

test.skip(process.env.FTB_RUN_ACTUAL_AI !== '1', 'Explicit actual-AI verification only; consumes model quota.')

test('actual selected model creates Cyberpunk Neon through browser-approved canonical import', async ({ browser }: { browser: Browser }): Promise<void> => {
  test.setTimeout(600_000)
  const directory: string = resolve('docs/verification/ftb-055')
  mkdirSync(directory, { recursive: true })
  const runDirectory: string = mkdtempSync(resolve('.git/ftb-actual-ai-'))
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
    await page.getByLabel('Theme tools', { exact: true }).click()
    await page.getByRole('button', { name: 'Pair local client' }).click()
    const pairingId: string = (await page.getByTestId('pairing-id').textContent()) ?? ''
    const canonical: string = await page.evaluate((): string => {
      const activeId: string = sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? ''
      return localStorage.getItem(`ftb-theme:${activeId}`) ?? ''
    })
    expect(pairingId).toMatch(/^[a-f0-9]{64}$/)
    expect(JSON.parse(canonical).schemaVersion).toBe(10)
    const prompt: string = `Pairing ID: ${pairingId}.

Use only the native filament-theme-builder MCP tools and follow this exact workflow:
1. Call local_theme_pair with the pairing ID and wait for approved.
2. Call local_theme_export for the active theme. Use the returned "json" string as the complete canonical schema-10 document; do not wrap the export envelope.
3. In that document, set foundations.palettes.primary.base to "#22d3ee" and set top-level colors.primary to "#22d3ee" as well; the top-level value is derived from the palette base during normalization. Set foundations.surfaces.page.dark to "#050510". Preserve every other field and all foundations.explicitPaths entries; add "palettes.primary.base" and "surfaces.page.dark" to foundations.explicitPaths. Do not add colors.primary or other top-level mirrors to explicitPaths. Before importing, confirm the raw_json string contains foundations.palettes.primary.base "#22d3ee" and foundations.surfaces.page.dark "#050510".
4. Call local_theme_import_preview with pairing_id, raw_json set to the complete canonical document, filename "filament-theme.json", and proposed_name "Cyberpunk Neon". Do not import the unmodified export.
5. Poll local_theme_import_status with the exact operation_id. If rejected, use the returned validation error to correct the document and submit one corrected preview; never resubmit the same invalid document.
6. After approval, verify the active theme name, persisted schema-10 values, and rendered dark page. Report only observed results. The user reviews the browser proposal; this test handles browser approval. Do not edit files, run shell commands, or delegate.`
    expect(prompt).toContain(`Pairing ID: ${pairingId}.`)
     ai = launchActualAi(prompt, runDirectory, await readActualAiPreflight(page, pairingId), undefined, { scenarioId: 'ftb-055-cyberpunk-neon', criterion: 'create-theme-and-render' })
    const pendingPair: Record<string, unknown> = await awaitAiPhase(ai, (event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_pair' && event.status === 'pending')
    expect(pendingPair.pairingId).toBe(pairingId)
    const approvalRequest: Promise<Request> = page.waitForRequest((request: Request): boolean => request.url().endsWith(`/pairings/${pairingId}/approve`))
    const approvalResponse: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().endsWith(`/pairings/${pairingId}/approve`))
    await page.getByRole('button', { name: 'Approve pairing' }).click()
    const request: Request = await approvalRequest
    const response: Response = await approvalResponse
    const responseBody: { version?: number; status?: string; sessionId?: string } = await response.json() as { version?: number; status?: string; sessionId?: string }
    expect(request.url()).toContain(`/pairings/${pairingId}/approve`)
    expect(request.postDataJSON()).toMatchObject({ version: 1 })
    expect(response.status()).toBe(200)
    expect(responseBody).toMatchObject({ version: 1, status: 'approved' })
    expect(responseBody.sessionId).toBeTruthy()
    console.log(JSON.stringify({ pairingId, toolPairingId: pendingPair.pairingId, approvalStatus: response.status() }))
    await expect(page.getByRole('status').filter({ hasText: 'Local client connected.' })).toBeVisible({ timeout: 30_000 })
    await awaitAiPhase(ai, (event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_pair' && event.status === 'approved')
    const imported: Record<string, unknown> = await awaitAiPhase(ai, (event: Record<string, unknown>): boolean => event.tool === 'filament-theme-builder_local_theme_import_preview' && typeof event.operationId === 'string')
    const dialog: Locator = page.getByRole('dialog', { name: 'Import preview', exact: true })
    await expect(dialog).toBeVisible({ timeout: 30_000 })
    await expect(dialog).toHaveAttribute('data-operation-id', String(imported.operationId))
    await expect(dialog.getByLabel('Theme name', { exact: true })).toHaveValue('Cyberpunk Neon')
    await page.screenshot({ path: resolve(directory, 'cyberpunk-mcp-confirmation.png') })
     await new Promise<void>((resolveDelay: () => void): void => { setTimeout(resolveDelay, 8_500) })
    await expect(dialog).toBeVisible()
    const grantResponsePromise: Promise<Response> = page.waitForResponse((candidate: Response): boolean => candidate.url().endsWith('/authorize-apply'))
    const grantRequestStartedAt: number = Date.now()
    await dialog.getByRole('button', { name: 'Confirm import' }).click()
    const grantResponse: Response = await grantResponsePromise
    const grantBody: { grantExpiresAt?: number } = await grantResponse.json() as { grantExpiresAt?: number }
    const browserDateAtResponse: number = await page.evaluate((): number => Date.now())
    const serverDate: string | null = grantResponse.headers().date ?? null
    const requestTiming: ReturnType<Request['timing']> = grantResponse.request().timing()
    console.log(JSON.stringify({ grantStatus: grantResponse.status(), grantExpiresAt: grantBody.grantExpiresAt ?? null, serverDate, browserDateAtResponse, requestDurationMs: Date.now() - grantRequestStartedAt, responseTimingMs: requestTiming.responseEnd > requestTiming.startTime ? requestTiming.responseEnd - requestTiming.startTime : null }))
    await expect(dialog).toBeHidden()
    await awaitAiPhase(ai, (event: Record<string, unknown>): boolean => event.operationId === imported.operationId && event.status === 'approved')
    await expect.poll(async (): Promise<string> => page.evaluate((): string => localStorage.getItem('ftb-themes') ?? '')).toContain('Cyberpunk Neon')
    await assertActualAiEndState(page, { themeName: 'Cyberpunk Neon', schemaVersion: 10 })
    const activeTheme: { activeId: string; name: string; state: { schemaVersion: number; colors: { primary: string }; foundations: { surfaces: { page: { dark: string } } } } } = await page.evaluate((): { activeId: string; name: string; state: { schemaVersion: number; colors: { primary: string }; foundations: { surfaces: { page: { dark: string } } } } } => {
      const activeId: string = sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? ''
      const themes: Array<{ id: string; name: string }> = JSON.parse(localStorage.getItem('ftb-themes') ?? '[]') as Array<{ id: string; name: string }>
      const activeRecord: { id: string; name: string } | undefined = themes.find((theme: { id: string; name: string }): boolean => theme.id === activeId)
      return { activeId, name: activeRecord?.name ?? '', state: JSON.parse(localStorage.getItem(`ftb-theme:${activeId}`) ?? '{}') as { schemaVersion: number; colors: { primary: string }; foundations: { surfaces: { page: { dark: string } } } } }
    })
    expect(activeTheme.name).toBe('Cyberpunk Neon')
    expect(await page.locator('[data-active-theme-name]').textContent()).toBe('Cyberpunk Neon')
    const state: typeof activeTheme.state = activeTheme.state
    expect(state.schemaVersion).toBe(10)
    expect(state.colors.primary).toBe('#22d3ee')
    expect(state.foundations.surfaces.page.dark).toBe('#050510')
    await page.reload()
    await expect(page.locator('[data-active-theme-name]')).toHaveText('Cyberpunk Neon')
    const darkMode: Locator = page.getByRole('button', { name: 'Dark mode' }).first()
    if ((await darkMode.getAttribute('aria-pressed')) !== 'true' && (await darkMode.getAttribute('aria-checked')) !== 'true') await darkMode.click()
    const runtime: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
    expect(runtime).toBeDefined()
    await expect(runtime!.locator('body')).toHaveCSS('background-color', 'rgb(5, 5, 16)', { timeout: 20_000 })
    await page.getByLabel('Theme tools', { exact: true }).click()
    await page.screenshot({ path: resolve(directory, 'cyberpunk-theme-result.png') })
    await finishActualAi(ai)
    writeActualAiEvidence(directory, { scenarioId: 'ftb-055-cyberpunk-neon', operationId: imported.operationId, selectedModel: process.env.FTB_MCP_TEST_MODEL ?? 'opencode-go/gpt-5.6-luna', modelSession: 'redacted-by-summary' })
    await savePromptEvidence(browser, prompt.replaceAll(pairingId, '[pairing redacted]'), directory, String(imported.operationId))
  } catch (error) {
    try { await captureSanitizedFailure(page, runDirectory, { phase: 'actual-ai', status: ai?.child.exitCode === 0 ? 'assertion-failure' : 'launcher-or-tool-failure', reason: error instanceof Error ? error.message : 'unknown failure', timingMs: Date.now() - startedAt, errors: [error instanceof Error ? error.message : 'unknown failure'], networkEvents, transcriptTail: ai?.output().split('\n'), relayTraffic: networkEvents }) } catch { /* Preserve the original assertion or launcher error. */ }
    throw error
  } finally {
    if (ai) {
      if (ai.child.exitCode === null) ai.child.kill('SIGTERM')
    }
    await page.close()
  }
})
