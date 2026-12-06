import { expect, test, type Frame, type Locator, type Page, type Response } from '@playwright/test'
import type { McpToolCallResult, StdioMcpClient } from './support/stdio-mcp-client.model'
import type { DensitySnapshot } from './support/density-mcp.model'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import { composeLocalThemeCommand, startStdioMcpClient } from './support/stdio-mcp-client'
import { confirmIntent, discoverCapabilities, pairLocalClient, resultStatus, waitForOperation } from './support/density-mcp'

test.skip(process.env.COMPOSE_E2E !== '1', 'FTB-012 MCP density requires the isolated Compose gateway.')

test('waitForOperation preserves expected terminal statuses and bounds unexpected or pending results', async (): Promise<void> => {
  const client: StdioMcpClient = {
    call: async (_name: string, args: Record<string, unknown>): Promise<McpToolCallResult> => ({ structuredContent: { status: args.operation_id === 'cancel' ? 'rejected' : 'approved' }, content: [], isError: false }),
  } as unknown as StdioMcpClient
  await expect((await waitForOperation(client, 'success', 'approved')).status).toBe('approved')
  await expect((await waitForOperation(client, 'cancel', 'rejected')).status).toBe('rejected')

  const unexpected: StdioMcpClient = {
    call: async (): Promise<McpToolCallResult> => ({ structuredContent: { status: 'failed', error_category: 'secret-token=should-not-leak' }, content: [], isError: true }),
  } as unknown as StdioMcpClient
  await expect(waitForOperation(unexpected, 'operation:secret', 'approved')).rejects.toThrow(/status=failed.*error_category=unknown/)
  await expect(waitForOperation({ call: async (): Promise<McpToolCallResult> => ({ structuredContent: { status: 'pending' }, content: [], isError: false }) } as unknown as StdioMcpClient, 'pending', 'approved', 1)).rejects.toThrow(/timed out.*operation=pending.*expected=approved/)
})

async function densitySnapshot(page: Page): Promise<DensitySnapshot> {
  return page.evaluate((): DensitySnapshot => ({
    density: document.querySelector<HTMLInputElement>('#density')?.value ?? null,
    spacing2: document.querySelector<HTMLInputElement>('#spacing-2')?.value ?? null,
    spacing4: document.querySelector<HTMLInputElement>('#spacing-4')?.value ?? null,
    spacing6: document.querySelector<HTMLInputElement>('#spacing-6')?.value ?? null,
    radius: document.querySelector<HTMLSelectElement>('#radius')?.value ?? null,
    activeTheme: localStorage.getItem('ftb-theme-active'),
    themes: localStorage.getItem('ftb-themes'),
    themeState: localStorage.getItem(`ftb-theme:${localStorage.getItem('ftb-theme-active') ?? ''}`),
  }))
}

async function rejectInvalidIntent(page: Page, client: StdioMcpClient, args: Record<string, unknown>): Promise<void> {
  const operation: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', args))
  const preview: Locator = page.getByRole('dialog', { name: 'Import preview' })
  await expect.poll(async (): Promise<unknown> => resultStatus(await client.call('local_theme_operation_status', { operation_id: operation.operation_id })).status, { timeout: 30_000 }).toBe('rejected')
  await expect(preview).toHaveCount(0)
}

test('MCP density is authenticated, shared, previewed, persisted, exported, and geometry-parity safe', async ({ page }: { page: Page }): Promise<void> => {
  test.setTimeout(240_000)
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  const composeBaseUrl: string = process.env.COMPOSE_BASE_URL ?? 'http://127.0.0.1:4175'
  const relayResponses: Array<{ url: string; status: number; reason: string | null }> = []
  page.on('response', (response: Response): void => { if (response.url().includes('/local-theme/relay/')) relayResponses.push({ url: response.url(), status: response.status(), reason: response.headers()['x-ftb-relay-reason'] ?? null }) })
  try {
    await client.initialize()
    expect(resultStatus(await client.call('local_theme_token_operation', { pairing_id: 'unauthorized', action: 'discover' }))).toEqual({ error: 'pairing_required' })
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    let pairingId: string = await pairLocalClient(page, client)
    const discovery: Record<string, unknown> = await discoverCapabilities(client, pairingId)
    expect(discovery.foundation_targets).toEqual(expect.arrayContaining([expect.objectContaining({ target: { kind: 'foundation', path: 'density' }, type: 'enum:compact|default|spacious', modes: ['shared'], actions: ['read', 'preview', 'set', 'reset'] })]))
    expect(discovery.actions).toEqual(expect.arrayContaining(['read', 'preview', 'set', 'reset']))

    const unchangedBeforeInvalid: DensitySnapshot = await densitySnapshot(page)
    await rejectInvalidIntent(page, client, { pairing_id: pairingId, action: 'link', target: { kind: 'foundation', path: 'density' }, value: 'compact' })
    await rejectInvalidIntent(page, client, { pairing_id: pairingId, action: 'set', target: { kind: 'foundation', path: 'density' }, value: 'invalid' })
    await rejectInvalidIntent(page, client, { pairing_id: pairingId, action: 'set', target: { kind: 'foundation', path: 'density.light' }, value: 'compact' })
    expect(await densitySnapshot(page)).toEqual(unchangedBeforeInvalid)

    const canceled: Record<string, unknown> = await confirmIntent(page, client, { pairing_id: pairingId, action: 'set', target: { kind: 'foundation', path: 'density' }, value: 'compact' }, false)
    expect(canceled.status).toBe('rejected')
    await expect(page.locator('#density')).toHaveValue('default')

    for (const value of ['compact', 'default', 'spacious'] as const) {
      await confirmIntent(page, client, { pairing_id: pairingId, action: 'set', target: { kind: 'foundation', path: 'density' }, value }, true)
      await expect(page.locator('#density')).toHaveValue(value)
      await expect(page.locator('#spacing-2')).toHaveValue(value === 'compact' ? '6' : value === 'spacious' ? '12' : '8')
    }
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.locator('#density')).toHaveValue('default')
    await page.getByRole('button', { name: 'Redo' }).click()
    await expect(page.locator('#density')).toHaveValue('spacious')

    await page.locator('#spacing-6').fill('23')
    await page.locator('#radius').selectOption('lg')
    await confirmIntent(page, client, { pairing_id: pairingId, action: 'create-color', target: { kind: 'user-color', name: 'accent' }, value: '#123456' }, true)
    await confirmIntent(page, client, { pairing_id: pairingId, action: 'set', target: { kind: 'semantic', targetId: 'form.product-name', controlId: 'background', scope: 'global' }, value: '#abcdef' }, true)
    await confirmIntent(page, client, { pairing_id: pairingId, action: 'set', target: { kind: 'raw', selector: '.fi-sidebar', property: 'padding' }, value: '12px' }, true)
    try { await confirmIntent(page, client, { pairing_id: pairingId, action: 'set', target: { kind: 'palette-base', name: 'primary' }, value: '#0f766e' }, true) } catch (error) { console.log(JSON.stringify({ densityPaletteFailure: { relayResponses } })); throw error }
    await expect.poll(async (): Promise<string> => (await densitySnapshot(page)).themeState ?? '').toContain('#0f766e')
    const beforeDensityPreview: DensitySnapshot = await densitySnapshot(page)
    const densityOperation: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'set', target: { kind: 'foundation', path: 'density' }, value: 'compact' }))
    try { await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 }) } catch (error) { console.log(JSON.stringify({ densityPreviewFailure: { relayResponses, operationId: densityOperation.operation_id, status: resultStatus(await client.call('local_theme_operation_status', { operation_id: densityOperation.operation_id })) } })); throw error }
    expect(await densitySnapshot(page)).toEqual(beforeDensityPreview)
    await page.getByRole('button', { name: 'Confirm import' }).click()
    await expect.poll(async (): Promise<unknown> => resultStatus(await client.call('local_theme_operation_status', { operation_id: densityOperation.operation_id })).status).toBe('approved')
    const afterDensitySet: DensitySnapshot = await densitySnapshot(page)
    expect(afterDensitySet.spacing6).toBe('23')
    expect(afterDensitySet.radius).toBe('lg')
    expect(afterDensitySet.themeState).toEqual(expect.stringContaining('accent'))
    expect(afterDensitySet.themeState).toEqual(expect.stringContaining('#abcdef'))
    expect(afterDensitySet.themeState).toEqual(expect.stringContaining('12px'))
    expect(afterDensitySet.themeState).toEqual(expect.stringContaining('#0f766e'))

    const activeThemeId: string = await page.evaluate((): string => localStorage.getItem('ftb-theme-active') ?? '')
    const exportOperation: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'read', target: { kind: 'foundation', path: 'density' }, theme_id: activeThemeId }))
    const exported: Record<string, unknown> = await waitForOperation(client, String(exportOperation.operation_id), 'approved')
    const exportResult: Record<string, unknown> = exported.result !== null && typeof exported.result === 'object' ? exported.result as Record<string, unknown> : {}
    const readJson: Record<string, unknown> = JSON.parse(String(exportResult.json ?? '{}')) as Record<string, unknown>
    expect((readJson.read as Record<string, unknown>).effective).toBe('compact')
    await page.reload()
    await expect(page.locator('#density')).toHaveValue('compact')
    pairingId = await pairLocalClient(page, client)

    await page.locator('#density').selectOption('compact')
    const stale: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'set', target: { kind: 'foundation', path: 'density' }, value: 'default' }))
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 })
    const currentPrimary: string = await page.locator('#toolbar-primary-color').inputValue()
    const alternatePrimary: string = currentPrimary.toLowerCase() === '#0f766e' ? '#1d4ed8' : '#0f766e'
    await page.locator('#toolbar-primary-color').evaluate((element: HTMLInputElement, value: string): void => { element.value = value; element.dispatchEvent(new Event('input', { bubbles: true })); element.dispatchEvent(new Event('change', { bubbles: true })) }, alternatePrimary)
    await expect(page.locator('#toolbar-primary-color')).toHaveValue(alternatePrimary)
    await page.getByRole('button', { name: 'Confirm import' }).click()
    try { await expect(page.getByRole('alert')).toContainText(/stale/i) } catch (error) { console.log(JSON.stringify({ densityStaleFailure: { currentPrimary, alternatePrimary, status: resultStatus(await client.call('local_theme_operation_status', { operation_id: stale.operation_id })), relayResponses: relayResponses.slice(-12) } })); throw error }
    expect((await waitForOperation(client, String(stale.operation_id), 'rejected')).status).toBe('rejected')
    await page.getByRole('button', { name: 'Cancel import' }).click()
    await expect(page.locator('#density')).toHaveValue('compact')

    await page.goto(`${composeBaseUrl}/demo/admin/login`)
    await page.locator('#form\\.email').fill('user')
    await page.locator('#form\\.password').fill('password')
    await page.locator('#form').evaluate((form: HTMLFormElement): void => form.requestSubmit())
    await expect(page).toHaveURL(`${composeBaseUrl}/demo/admin`)
    const nativePage: Page = await page.context().newPage()
    await nativePage.goto(`${composeBaseUrl}/demo/admin/tables-showcase`)
    await page.goto(builderBaseUrl)
    pairingId = await pairLocalClient(page, client)
    await page.evaluate((url: string): void => { document.querySelector<HTMLIFrameElement>('iframe[title="Filament preview"]')!.src = url }, `${composeBaseUrl}/demo/admin/tables-showcase`)
    await expect.poll((): string => page.frames().find((frame: Frame): boolean => /\/demo\/admin\/tables-showcase/.test(frame.url()))?.url() ?? '', { timeout: 20_000 }).toContain('/demo/admin/tables-showcase')
    const previewFrame: Frame | null = page.frame({ url: /\/demo\/admin\/tables-showcase/ })
    await expect(previewFrame!.locator('.fi-ta')).toHaveCount(3)
    const measure: (frame: Frame | Page) => Promise<number[]> = async (frame: Frame | Page): Promise<number[]> => frame.locator('.fi-ta').evaluateAll((tables: Element[]): number[] => tables.map((table: Element): number => table.querySelector('tbody tr:not(.fi-ta-group-header-row)')!.getBoundingClientRect().height))
    const nativeRows: number[] = await measure(nativePage)
    const compactRows: number[] = await measure(previewFrame!)
    expect(compactRows).toEqual(nativeRows.map((height: number): number => height - 8))
    await confirmIntent(page, client, { pairing_id: pairingId, action: 'reset', target: { kind: 'foundation', path: 'density' } }, true)
    const resetRows: number[] = await measure(previewFrame!)
    expect(resetRows).toEqual(nativeRows)
    const afterDensityReset: DensitySnapshot = await densitySnapshot(page)
    expect(afterDensityReset.spacing6).toBe('23')
    expect(afterDensityReset.radius).toBe('lg')
    expect(afterDensityReset.themeState).toEqual(expect.stringContaining('accent'))
    expect(afterDensityReset.themeState).toEqual(expect.stringContaining('#abcdef'))
    expect(afterDensityReset.themeState).toEqual(expect.stringContaining('12px'))
    expect(afterDensityReset.themeState).toEqual(expect.stringContaining(alternatePrimary))
    await nativePage.close()
  } finally {
    await client.close()
  }
})
