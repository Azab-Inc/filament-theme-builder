import { test, expect, type Locator } from '@playwright/test'
import { builderBaseUrl } from './urls'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { composeLocalThemeCommand, startStdioMcpClient } from './support/stdio-mcp-client'
import type { McpToolCallResult } from './support/stdio-mcp-client.model'

test.beforeEach(async ({ page }: { page: import('@playwright/test').Page }): Promise<void> => {
  await page.addInitScript((): void => {
    localStorage.setItem('ftb-onboarding-tour', JSON.stringify({ schemaVersion: 1, completedAt: '2026-11-19T00:00:00.000Z' }))
  })
})

async function openTools(page: import('@playwright/test').Page): Promise<void> {
  const summary: import('@playwright/test').Locator = page.locator('summary[data-tour="tools"]')
  if (!(await page.getByRole('button', { name: 'Import theme' }).isVisible())) await summary.click()
}

async function localThemeCollection(page: import('@playwright/test').Page): Promise<Array<{ id: string | null; name: string | undefined }>> {
  return page.locator('[data-local-theme-row]').evaluateAll((rows: Element[]): Array<{ id: string | null; name: string | undefined }> => rows.map((row: Element): { id: string | null; name: string | undefined } => ({
    id: row.getAttribute('data-local-theme-row'), name: row.querySelector('strong')?.textContent?.trim(),
  })))
}

async function browserStorage(page: import('@playwright/test').Page): Promise<string> {
  return page.evaluate((): string => JSON.stringify(Object.entries(localStorage).sort(([left]: [string, string], [right]: [string, string]): number => left.localeCompare(right))))
}

async function currentThemeAsLegacySidebarImport(page: import('@playwright/test').Page): Promise<Buffer> {
  const legacyTheme: string = await page.evaluate((): string => {
    const activeId: string = localStorage.getItem('ftb-theme-active') ?? ''
    const entry: string | undefined = localStorage.getItem(`ftb-theme:${activeId}`) ?? localStorage.getItem('ftb-theme') ?? Object.values(localStorage).find((value: string): boolean => value.includes('"schemaVersion":10'))
    if (!entry) throw new Error('Could not find the current theme in browser storage')
    const stored: Record<string, unknown> = JSON.parse(entry)
    const candidates: Array<Record<string, unknown> | undefined> = [stored, stored.theme as Record<string, unknown> | undefined, (stored.theme as Record<string, unknown> | undefined)?.theme as Record<string, unknown> | undefined]
    const current: Record<string, unknown> | undefined = candidates.find((candidate: Record<string, unknown> | undefined): boolean => candidate?.schemaVersion === 10 && typeof candidate.branding === 'object' && typeof candidate.foundations === 'object')
    if (!current) throw new Error('Could not find a canonical current theme in browser storage')
    const branding: Record<string, unknown> = { ...(current.branding as Record<string, unknown>), sidebar: 'top-navigation' }
    delete branding.topbar
    delete branding.topNavigation
    delete branding.explicitSettings
    const legacy: Record<string, unknown> = { ...current, schemaVersion: 8, branding }
    delete legacy.locks
    return JSON.stringify(legacy)
  })
  return Buffer.from(legacyTheme)
}

test('browser import previews before creating a fresh local theme', async ({ page }: { page: import('@playwright/test').Page }): Promise<void> => {
  await page.goto(builderBaseUrl)
  await page.getByLabel('Theme tools', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Import theme' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Pair local client/i })).toBeEnabled()
  const activeBefore = await page.locator('[data-active-theme-name]').textContent()
  const themesBeforeCancel = await localThemeCollection(page)
  const storageBeforeCancel = await browserStorage(page)
  await openTools(page)
  await page.getByRole('button', { name: 'Import theme' }).click()
  await page.getByLabel('Theme JSON file', { exact: true }).setInputFiles('e2e/fixtures/theme-import/v1.json')
  const preview: Locator = page.getByRole('dialog', { name: 'Import preview' })
  await expect(preview).toBeVisible()
  await expect(preview).toContainText('v1.json')
  await expect(preview).toContainText('1 → 2 → 3 → 4')
  await expect(preview).toContainText('SHA-256')
  await expect(preview).toContainText('51 bytes')
  await expect(page.locator('[data-active-theme-name]')).toHaveText(activeBefore ?? '')
  await page.getByRole('textbox', { name: 'Theme name' }).fill('Imported example')
  await page.getByRole('button', { name: 'Cancel import' }).click()
  await expect(page.locator('[data-active-theme-name]')).not.toHaveText('Imported example')
  expect(await localThemeCollection(page)).toEqual(themesBeforeCancel)
  expect(await browserStorage(page)).toBe(storageBeforeCancel)

  const themesBeforeInvalidFile = await localThemeCollection(page)
  const storageBeforeInvalidFile = await browserStorage(page)
  await openTools(page)
  await page.getByRole('button', { name: 'Import theme' }).click()
  await page.getByLabel('Theme JSON file', { exact: true }).setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{') })
  const importError = page.getByRole('alert')
  await expect(importError).toBeVisible()
  await expect(importError).toHaveText(/\S+/)
  expect(await localThemeCollection(page)).toEqual(themesBeforeInvalidFile)
  expect(await browserStorage(page)).toBe(storageBeforeInvalidFile)
  await page.getByRole('button', { name: 'Cancel import' }).click()

  await openTools(page)
  await page.getByRole('button', { name: 'Import theme' }).click()
  await page.getByLabel('Theme JSON file', { exact: true }).setInputFiles('e2e/fixtures/theme-import/v1.json')
  await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Theme name' }).fill('Imported confirmed')
  await page.getByRole('button', { name: 'Confirm import' }).click()
  await expect(page.locator('[data-active-theme-name]')).toHaveText('Imported confirmed')
})

test('canonical imports warn about missing provenance and custom generated shades without applying them', async ({ page }: { page: import('@playwright/test').Page }): Promise<void> => {
  await page.goto(builderBaseUrl)
  const activeBefore: string = await page.locator('[data-active-theme-name]').textContent() ?? ''
  const storageBefore: string = await browserStorage(page)
  const payload: string = await page.evaluate((): string => {
    const activeId: string = localStorage.getItem('ftb-theme-active') ?? ''
    const entry: string | undefined = localStorage.getItem(`ftb-theme:${activeId}`) ?? localStorage.getItem('ftb-theme') ?? Object.values(localStorage).find((value: string): boolean => value.includes('"schemaVersion":10'))
    if (!entry) throw new Error('Could not find canonical theme')
    const stored: Record<string, unknown> = JSON.parse(entry)
    const candidates: Array<Record<string, unknown> | undefined> = [stored, stored.theme as Record<string, unknown> | undefined, (stored.theme as Record<string, unknown> | undefined)?.theme as Record<string, unknown> | undefined]
    const current: Record<string, unknown> = candidates.find((candidate: Record<string, unknown> | undefined): boolean => candidate?.schemaVersion === 10 && typeof candidate.foundations === 'object') ?? ((): never => { throw new Error('Could not find canonical theme') })()
    const foundations: Record<string, unknown> = structuredClone(current.foundations) as Record<string, unknown>
    foundations.radius = 'sm'
    foundations.explicitPaths = (foundations.explicitPaths as string[]).filter((path: string): boolean => path !== 'radius')
    const palettes: Record<string, Record<string, unknown>> = foundations.palettes as Record<string, Record<string, unknown>>
    const primary: Record<string, unknown> = palettes.primary
    primary.shades = { ...(primary.shades as Record<string, string>), 500: '#010203' }
    primary.overrides = {}
    return JSON.stringify({ ...current, foundations })
  })
  await page.getByLabel('Theme tools', { exact: true }).click()
  await page.getByRole('button', { name: 'Import theme' }).click()
  await page.getByLabel('Theme JSON file', { exact: true }).setInputFiles({ name: 'canonical-warning.json', mimeType: 'application/json', buffer: Buffer.from(payload) })
  const preview: Locator = page.getByRole('dialog', { name: 'Import preview' })
  await expect(preview).toBeVisible()
  await expect(page.getByRole('region', { name: 'Import warnings' })).toContainText('radius')
  await expect(page.getByRole('region', { name: 'Import warnings' })).toContainText('primary palette shade 500')
  await expect(page.getByRole('button', { name: 'Confirm import' })).toBeVisible()
  await expect(page.locator('[data-active-theme-name]')).toHaveText(activeBefore)
  expect(await browserStorage(page)).toBe(storageBefore)
  await page.getByRole('button', { name: 'Cancel import' }).click()
  await expect(preview).toBeHidden()
  expect(await browserStorage(page)).toBe(storageBefore)
})

test('legacy top-navigation imports become a usable sidebar when disabled and export the resolved value', async ({ page }: { page: import('@playwright/test').Page }): Promise<void> => {
  await page.goto(builderBaseUrl)
  const tour: Locator = page.locator('.driver-popover:visible')
  if (await tour.count()) await tour.getByRole('button', { name: 'Skip tour' }).click()
  const legacyImport: Buffer = await currentThemeAsLegacySidebarImport(page)
  await page.getByLabel('Theme tools', { exact: true }).click()
  await page.getByRole('button', { name: 'Import theme' }).click()
  await page.getByLabel('Theme JSON file', { exact: true }).setInputFiles({ name: 'legacy-v8-top-navigation.json', mimeType: 'application/json', buffer: legacyImport })
  const preview: Locator = page.getByRole('dialog', { name: 'Import preview' })
  await expect(preview).toContainText('8 → 9')
  await page.getByRole('textbox', { name: 'Theme name' }).fill('Legacy sidebar import')
  await page.getByRole('button', { name: 'Confirm import' }).click()

  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
  const topNavigation: Locator = page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation', { exact: true })
  await expect(topNavigation).toHaveValue('enabled')
  await topNavigation.selectOption('disabled')

  const frame: Frame | undefined = page.frames().find((candidate: Frame): boolean => candidate.url().includes('/demo/admin'))
  expect(frame).toBeDefined()
  await expect(frame?.locator('.fi-sidebar').first()).toBeVisible()
  await expect(frame?.locator('.fi-sidebar-item-btn:visible').first()).toBeVisible()

  await page.locator('summary[data-tour="exports"]').click()
  const downloadPromise: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PanelProvider branding config' }).click()
  const download: Download = await downloadPromise
  const stream: NodeJS.ReadableStream | null = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream ?? []) chunks.push(Buffer.from(chunk as Uint8Array))
  const output: string = Buffer.concat(chunks).toString('utf8')
  expect(output).toContain('->topNavigation(false)')
})

test('real ftb:mcp import previews, cancels, rejects stale state, confirms once, and revokes', async ({ page }: { page: import('@playwright/test').Page }): Promise<void> => {
  test.skip(process.env.COMPOSE_E2E !== '1', 'Real MCP integration requires the Compose demo-php service.')
  test.setTimeout(150_000)
  const client = await startStdioMcpClient(composeLocalThemeCommand)
  const rawJson = readFileSync(resolve(process.cwd(), 'e2e/fixtures/theme-import/v1.json'), 'utf8')
  const status = (result: McpToolCallResult) => result.structuredContent
  try {
    expect((await client.initialize()).protocolVersion).toBe('2025-11-25')
    expect(await client.listTools()).toEqual(expect.arrayContaining(['local_theme_pair', 'local_theme_import_preview', 'local_theme_operation_status']))
    await page.goto(builderBaseUrl)
    await page.getByLabel('Theme tools', { exact: true }).click()
    const themesBefore = await localThemeCollection(page)
    const storageBefore = await browserStorage(page)
    await page.getByRole('button', { name: 'Pair local client' }).click()
    const pairingId = await page.getByTestId('pairing-id').textContent()
    expect(pairingId).toMatch(/^[A-Za-z0-9_-]{16,}$/)
    await client.call('local_theme_pair', { pairing_id: pairingId })
    await expect(page.getByRole('button', { name: 'Approve pairing' })).toBeVisible()
    const approvalResponse = page.waitForResponse((response) => response.url().endsWith(`/local-theme/relay/pairings/${pairingId}/approve`))
    await page.getByRole('button', { name: 'Approve pairing' }).click()
    expect((await approvalResponse).status()).toBe(200)
    await expect.poll(async () => (await client.call('local_theme_pair', { pairing_id: pairingId })).structuredContent.status)
      .toBe('approved')
    await expect(page.locator('section[aria-label="Local client pairing"]').getByRole('status')).toContainText('Local client connected')

    const invalid = status(await client.call('local_theme_import_preview', {
      pairing_id: pairingId, raw_json: '{', filename: 'filament-theme.json', proposed_name: 'Invalid live payload',
    }))
    expect(invalid.operation_id).toMatch(/^[a-f0-9]{64}$/)
    const preview = page.getByRole('dialog', { name: 'Import preview' })
    await expect(preview).toContainText(/Expected property name/, { timeout: 20_000 })
    await page.getByRole('button', { name: 'Cancel import' }).click()
    await expect.poll(async () => status(await client.call('local_theme_operation_status', { operation_id: invalid.operation_id })))
      .toMatchObject({ status: 'rejected', error_category: 'invalid_theme' })
    expect(await localThemeCollection(page)).toEqual(themesBefore)
    expect(await browserStorage(page)).toBe(storageBefore)

    const canceled = status(await client.call('local_theme_import_preview', {
      pairing_id: pairingId, raw_json: rawJson, filename: 'filament-theme.json', proposed_name: 'Canceled live import',
    }))
    await expect(preview).toBeVisible({ timeout: 20_000 })
    await expect(preview).toContainText('1 → 2 → 3 → 4')
    await page.getByRole('button', { name: 'Cancel import' }).click()
    await expect.poll(async () => status(await client.call('local_theme_operation_status', { operation_id: canceled.operation_id })))
      .toMatchObject({ status: 'rejected' })
    expect(await localThemeCollection(page)).toEqual(themesBefore)
    expect(await browserStorage(page)).toBe(storageBefore)

    const stale = status(await client.call('local_theme_import_preview', {
      pairing_id: pairingId, raw_json: rawJson, filename: 'filament-theme.json', proposed_name: 'Stale live import',
    }))
    await expect(preview).toBeVisible({ timeout: 20_000 })
    await page.locator('#toolbar-primary-color').evaluate((element: HTMLInputElement, value: string): void => { element.value = value; element.dispatchEvent(new Event('input', { bubbles: true })); element.dispatchEvent(new Event('change', { bubbles: true })) }, '#0f766e')
    await expect.poll(async (): Promise<string> => page.evaluate((): string => {
      const activeId: string = localStorage.getItem('ftb-theme-active') ?? ''
      return localStorage.getItem(`ftb-theme:${activeId}`) ?? ''
    })).toContain('#0f766e')
    await page.getByRole('button', { name: 'Confirm import' }).click()
    await expect.poll(async () => status(await client.call('local_theme_operation_status', { operation_id: stale.operation_id })))
      .toMatchObject({ status: 'rejected', error_category: 'stale_revision' })
    await expect(page.getByRole('alert')).toContainText(/stale/i)
    expect(await localThemeCollection(page)).toEqual(themesBefore)
    await page.getByRole('button', { name: 'Cancel import' }).click()

    const accepted = status(await client.call('local_theme_import_preview', {
      pairing_id: pairingId, raw_json: rawJson, filename: 'filament-theme.json', proposed_name: 'Task9 live import',
    }))
    await expect(preview).toBeVisible({ timeout: 20_000 })
    await page.getByRole('textbox', { name: 'Theme name' }).fill('Task9 live import confirmed')
    await page.getByRole('button', { name: 'Confirm import' }).click()
    await expect(page.locator('[data-active-theme-name]')).toHaveText('Task9 live import confirmed')
    await expect.poll(async () => status(await client.call('local_theme_operation_status', { operation_id: accepted.operation_id })))
      .toMatchObject({ status: 'approved' })
    const approved = status(await client.call('local_theme_operation_status', { operation_id: accepted.operation_id }))
    expect(approved.record_id).toEqual(expect.any(String))
    const recordId = approved.record_id
    await expect.poll(async () => status(await client.call('local_theme_operation_status', { operation_id: accepted.operation_id })))
      .toMatchObject({ status: 'approved', record_id: recordId })
    expect(await localThemeCollection(page)).toHaveLength(themesBefore.length + 1)

    const listing = status(await client.call('local_theme_list', { pairing_id: pairingId }))
    const listResult = page.waitForResponse((response) => response.url().endsWith(`/local-theme/relay/operations/${listing.operation_id}/result`)
      && response.request().method() === 'POST', { timeout: 25_000 })
    expect((await listResult).status()).toBe(200)
    const delivered = status(await client.call('local_theme_operation_status', { operation_id: listing.operation_id }))
    expect(delivered.status).toBe('approved')
    expect(delivered.result).toHaveProperty('themes')
    expect(delivered.result).toMatchObject({ themes: expect.arrayContaining([expect.objectContaining({ name: 'Task9 live import confirmed' })]) })
    const consumed = status(await client.call('local_theme_operation_status', { operation_id: listing.operation_id }))
    expect(consumed.status).toBe('approved')
    expect(consumed.result).toBeUndefined()

    await page.getByLabel('Theme tools', { exact: true }).click()
    const disconnectResponse = page.waitForResponse((response) => response.url().endsWith('/local-theme/relay/sessions/disconnect'))
    await page.getByRole('button', { name: 'Disconnect local client' }).click()
    expect((await disconnectResponse).status()).toBe(200)
    await expect(page.locator('section[aria-label="Local client pairing"]').getByRole('status')).toContainText('Local client disconnected')
    const revoked = await client.call('local_theme_list', { pairing_id: pairingId })
    expect(revoked.structuredContent).toEqual({ error: 'pairing_required' })
    await page.reload()
    await expect(page.locator('[data-active-theme-name]')).toHaveText('Task9 live import confirmed')
    expect(await localThemeCollection(page)).toHaveLength(themesBefore.length + 1)
  } finally {
    await client.close()
  }
})
