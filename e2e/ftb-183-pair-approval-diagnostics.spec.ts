import { expect, test, type ConsoleMessage, type Locator, type Page, type Request, type Response } from '@playwright/test'
import { createHash } from 'node:crypto'
import { builderBaseUrl } from './urls'
import { startStdioMcpClient } from './support/stdio-mcp-client'

const opencodeCommand: string[] = [
  'docker', 'compose', '-f', 'compose.dev.yaml', 'exec', '-T', 'demo-php', 'php', 'artisan', 'ftb:mcp',
]
const safeHash: (value: string) => string = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex')

test('real persistent stdio pairing observes the browser approval response and binds', async ({ page }: { page: Page }): Promise<void> => {
  test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the Compose gateway.')
  test.setTimeout(120_000)
  const client: Awaited<ReturnType<typeof startStdioMcpClient>> = await startStdioMcpClient(opencodeCommand)
  const relayResponses: Array<{ route: string; status: number; reason: string | null; timestamp: number }> = []
  const csrfTimeline: Array<{ timestamp: number; csrfHash: string | null }> = []
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  page.on('response', (response: Response): void => {
    if (!response.url().includes('/local-theme/relay/')) return
    const route: string = new URL(response.url()).pathname.replace(/\/[a-f0-9]{64}(?=\/|$)/g, '/:id')
    relayResponses.push({ route, status: response.status(), reason: response.headers()['x-ftb-relay-reason'] ?? null, timestamp: Date.now() })
    if (route.endsWith('/bootstrap') && response.ok()) void response.json().then((body: { csrfToken?: string }): void => { csrfTimeline.push({ timestamp: Date.now(), csrfHash: typeof body.csrfToken === 'string' ? safeHash(body.csrfToken) : null }) }).catch((): void => undefined)
  })
  page.on('console', (message: ConsoleMessage): void => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  page.on('pageerror', (error: Error): void => { pageErrors.push(error.message) })
  try {
    const cookiesBefore: Array<{ name: string; valueHash: string }> = (await page.context().cookies()).map(({ name, value }: { name: string; value: string }): { name: string; valueHash: string } => ({ name, valueHash: safeHash(value) }))
    await page.goto(builderBaseUrl)
    await page.getByLabel('Theme tools', { exact: true }).click()
    await page.getByRole('button', { name: 'Pair local client' }).click()
    const pairingId: string = (await page.getByTestId('pairing-id').textContent()) ?? ''
    expect(pairingId).toMatch(/^[a-f0-9]{64}$/)

    const pending: Awaited<ReturnType<typeof client.call>> = await client.call('local_theme_pair', { pairing_id: pairingId })
    expect(pending.structuredContent).toMatchObject({ pairing_id: pairingId, status: 'pending' })
    await expect(page.getByRole('button', { name: 'Approve pairing' })).toBeVisible({ timeout: 10_000 })

    const approvalRequest: Promise<Request> = page.waitForRequest((request: Request): boolean => request.url().endsWith(`/pairings/${pairingId}/approve`))
    const approvalResponse: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().endsWith(`/pairings/${pairingId}/approve`))
    await page.getByRole('button', { name: 'Approve pairing' }).click()
    const request: Request = await approvalRequest
    const response: Response = await approvalResponse
    const responseBody: { version?: number; status?: string; sessionId?: string } = await response.json() as { version?: number; status?: string; sessionId?: string }
    expect(response.status()).toBe(200)
    expect(responseBody).toMatchObject({ version: 1, status: 'approved' })
    expect(responseBody.sessionId).toMatch(/^[A-Za-z0-9]+$/)
    const statusResult: { status: number; body: { status?: string; sessionId?: string } } = await page.evaluate(async ({ pairingId: id, tabKey }: { pairingId: string; tabKey: string }): Promise<{ status: number; body: { status?: string; sessionId?: string } }> => {
      const result: Response = await fetch(`/local-theme/relay/pairings/${id}`, { headers: { 'X-FTB-Tab-Key': tabKey } })
      return { status: result.status, body: await result.json() as { status?: string; sessionId?: string } }
    }, { pairingId, tabKey: request.headers()['x-ftb-tab-key'] ?? '' })
    const statusBody: { status?: string; sessionId?: string } = statusResult.body
    console.log(JSON.stringify({ pairingIdHash: safeHash(pairingId), approvalStatus: responseBody.status, sessionIdHash: responseBody.sessionId ? safeHash(responseBody.sessionId) : null, persistedStatus: statusBody.status }))
    expect(statusResult.status).toBe(200)
    expect(statusBody.status).toBe('approved')
    await expect.poll(async (): Promise<string> => (await client.call('local_theme_pair', { pairing_id: pairingId })).structuredContent.status as string, { timeout: 15_000 }).toBe('approved')
    const list: Awaited<ReturnType<typeof client.call>> = await client.call('local_theme_list', { pairing_id: pairingId })
    const listOperationId: string = String(list.structuredContent.operation_id)
    expect(list.structuredContent.status).toBe('pending')
    const themeId: string = await page.evaluate((): string => sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? '')
    expect(themeId).toBeTruthy()
    const exported: Awaited<ReturnType<typeof client.call>> = await client.call('local_theme_export', { pairing_id: pairingId, theme_id: themeId })
    const exportOperationId: string = String(exported.structuredContent.operation_id)
    let exportStatus: Record<string, unknown> = {}
    await expect.poll(async (): Promise<string> => { exportStatus = (await client.call('local_theme_operation_status', { operation_id: exportOperationId })).structuredContent as Record<string, unknown>; return exportStatus.status as string }, { timeout: 30_000 }).toBe('approved')
    const exportResult: { json?: string; borderRead?: unknown } = exportStatus.result as { json?: string; borderRead?: unknown }
    const canonical: string = String(exportResult.json ?? '')
    expect(canonical).toContain('schemaVersion')
    expect(exportResult.borderRead).toEqual(expect.any(Array))
     const importedTheme: Record<string, unknown> = JSON.parse(canonical) as Record<string, unknown>
     const branding: Record<string, unknown> = importedTheme.branding as Record<string, unknown>
     branding.topbar = true
     branding.explicitSettings = Array.from(new Set([...(branding.explicitSettings as string[]), 'topbar']))
     const foundations: Record<string, unknown> = importedTheme.foundations as Record<string, unknown>
    const palettes: Record<string, unknown> = foundations.palettes as Record<string, unknown>
    const primary: Record<string, unknown> = palettes.primary as Record<string, unknown>
    const surfaces: Record<string, unknown> = foundations.surfaces as Record<string, unknown>
    const pageSurface: Record<string, unknown> = surfaces.page as Record<string, unknown>
    importedTheme.colors = { ...(importedTheme.colors as Record<string, unknown>), primary: '#22d3ee' }
    primary.base = '#22d3ee'
    pageSurface.dark = '#050510'
    foundations.explicitPaths = Array.from(new Set([...(foundations.explicitPaths as string[]), 'palettes.primary.base', 'surfaces.page.dark']))
    const preview: Awaited<ReturnType<typeof client.call>> = await client.call('local_theme_import_preview', { pairing_id: pairingId, raw_json: JSON.stringify(importedTheme), filename: 'filament-theme.json', proposed_name: 'Canonical dedup proof' })
    const previewOperationId: string = String(preview.structuredContent.operation_id)
    const dialog: Locator = page.getByRole('dialog', { name: 'Import preview', exact: true })
    await page.waitForTimeout(5_000)
    await expect(dialog).toBeVisible({ timeout: 20_000 })
    await new Promise<void>((resolveDelay: () => void): void => { setTimeout(resolveDelay, 8_500) })
    await expect(dialog).toBeVisible()
    expect((await client.call('local_theme_operation_status', { operation_id: previewOperationId })).structuredContent.status).toBe('pending')
    await page.getByRole('textbox', { name: 'Theme name' }).fill('Canonical dedup proof')
    await page.getByRole('button', { name: 'Confirm import' }).click()
    await expect.poll(async (): Promise<string> => (await client.call('local_theme_operation_status', { operation_id: previewOperationId })).structuredContent.status as string, { timeout: 30_000 }).toBe('approved')
    await expect(page.locator('[data-active-theme-name]')).toHaveText('Canonical dedup proof')
    const activePointer: string = await page.evaluate((): string => sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? '')
    expect(activePointer).toMatch(/^import-[a-f0-9]+$/)
    await page.getByRole('button', { name: 'Dark mode' }).first().click()
     const runtime: import('@playwright/test').Frame | undefined = page.frames().find((frame: import('@playwright/test').Frame): boolean => frame.url().includes('/demo/admin'))
     expect(runtime).toBeDefined()
     await expect(runtime!.locator('body')).toHaveClass(/fi-body-has-topbar/)
     await expect(runtime!.locator('body')).toHaveCSS('background-color', 'rgb(5, 5, 16)', { timeout: 20_000 })
     await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 31_000) })
     await expect.poll(async (): Promise<string> => (await client.call('local_theme_operation_status', { operation_id: listOperationId })).structuredContent.status as string, { timeout: 50_000, intervals: [1_000, 2_000, 5_000] }).toBe('approved')
     const cookiesAfter: Array<{ name: string; valueHash: string }> = (await page.context().cookies()).map(({ name, value }: { name: string; value: string }): { name: string; valueHash: string } => ({ name, valueHash: safeHash(value) }))
     const evidence: { relayResponses: typeof relayResponses; csrfTimeline: typeof csrfTimeline; cookiesBefore: typeof cookiesBefore; cookiesAfter: typeof cookiesAfter; consoleErrors: string[]; pageErrors: string[] } = { relayResponses, csrfTimeline, cookiesBefore, cookiesAfter, consoleErrors, pageErrors }
     expect(relayResponses.filter(({ reason }: { reason: string | null }): boolean => reason === 'csrf_invalid'), JSON.stringify(evidence)).toEqual([])
     expect(consoleErrors.join('\n'), JSON.stringify(evidence)).not.toContain('csrf_invalid')
     expect(pageErrors.join('\n'), JSON.stringify(evidence)).not.toContain('csrf_invalid')
     console.log(JSON.stringify({ listOperationIdHash: safeHash(listOperationId), relayResponses, csrfTimeline, cookiesBefore, cookiesAfter, consoleErrors, pageErrors }))
  } finally {
    await client.close()
  }
})
