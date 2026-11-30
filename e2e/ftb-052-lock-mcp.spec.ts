import { expect, test, type Locator, type Page } from '@playwright/test'
import type { StdioMcpClient } from './support/stdio-mcp-client.model'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import { composeLocalThemeCommand, startStdioMcpClient } from './support/stdio-mcp-client'
import { pairLocalClient, resultStatus, waitForOperation } from './support/density-mcp'
import { readDownload } from './support/ftb-052-padlocks'

test.skip(process.env.COMPOSE_E2E !== '1', 'FTB-052 lock MCP requires the isolated Compose gateway.')
test.setTimeout(120_000)

type Inventory = { themeId: string; revision: number; inventory: Array<{ identity: string; value: unknown; locked: boolean; valueType?: string }> }
type Session = { client: StdioMcpClient; pairingId: string; themeId: string; inventory: Inventory }

async function startSession(page: Page): Promise<Session> {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  await client.initialize()
  await page.goto(builderBaseUrl); await page.evaluate(resetBuilderStorage); await page.reload()
  const pairingId: string = await pairLocalClient(page, client)
  const themeId: string = await page.evaluate((): string => localStorage.getItem('ftb-theme-active') ?? '')
  expect(themeId).not.toBe('')
  return { client, pairingId, themeId, inventory: await readInventory(client, pairingId, themeId) }
}

async function readInventory(client: StdioMcpClient, pairingId: string, themeId: string): Promise<Inventory> {
  const response: ReturnType<typeof resultStatus> = resultStatus(await client.call('local_theme_lock_inventory', { pairing_id: pairingId, theme_id: themeId }))
  expect(response.operation_id).toMatch(/^[a-f0-9]{64}$/)
  const result: Inventory = (await waitForOperation(client, String(response.operation_id), 'approved')).result as Inventory
  expect(result.themeId).toBe(themeId); expect(result.revision).toEqual(expect.any(Number)); expect(result.inventory.length).toBeGreaterThan(0)
  return result
}

async function previewLock(page: Page, client: StdioMcpClient, args: Record<string, unknown>, expected: 'approved' | 'rejected'): Promise<Record<string, unknown>> {
  const response: ReturnType<typeof resultStatus> = resultStatus(await client.call('local_theme_lock_preview', args))
  expect(response.operation_id).toMatch(/^[a-f0-9]{64}$/)
  const dialog: Locator = page.getByRole('dialog', { name: 'Import preview' })
  await expect.poll(async (): Promise<{ dialog: boolean; status: string | undefined; error: string; errorCategory?: string; operationError?: string }> => {
    const operation: ReturnType<typeof resultStatus> = resultStatus(await client.call('local_theme_operation_status', { operation_id: String(response.operation_id) }))
    const observed: { dialog: boolean; status: string | undefined; error: string; errorCategory?: string; operationError?: string } = { dialog: await dialog.isVisible().catch((): false => false), status: operation.status, error: (await page.getByRole('alert').allTextContents()).join(' ').slice(0, 200), errorCategory: typeof operation.error_category === 'string' ? operation.error_category : undefined, operationError: typeof operation.error === 'string' ? operation.error : undefined }
    return observed
  }, { timeout: 20_000 }).toMatchObject({ dialog: true, status: 'pending', error: '' })
  expect(resultStatus(await client.call('local_theme_lock_apply', { operation_id: String(response.operation_id) })).status).toBe('pending')
  if (expected === 'approved') await page.getByRole('button', { name: 'Confirm import' }).click()
  else await page.getByRole('button', { name: 'Cancel import' }).click()
  const result: Awaited<ReturnType<typeof waitForOperation>> = await waitForOperation(client, String(response.operation_id), expected)
  if (expected === 'rejected') expect(result.error_category).toBeTruthy()
  return result
}

async function closeSession(session: Session): Promise<void> { await session.client.close() }

test('inventory auth lock unlock mixed export', async ({ page }: { page: Page }): Promise<void> => {
  const session: Session = await startSession(page); const { client, pairingId, themeId }: Session = session
  try {
    expect(await client.listTools()).toEqual(expect.arrayContaining(['local_theme_lock_inventory', 'local_theme_lock_read', 'local_theme_lock_preview', 'local_theme_lock_apply']))
    expect(resultStatus(await client.call('local_theme_lock_inventory', { pairing_id: 'unauthorized', theme_id: themeId }))).toEqual({ error: 'pairing_required' })
    const light: string = 'foundation.surfaces.page:light'; const dark: string = 'foundation.surfaces.page:dark'
    expect(session.inventory.inventory.some((entry: Inventory['inventory'][number]): boolean => entry.identity === light)).toBe(true)
    const read: ReturnType<typeof resultStatus> = resultStatus(await client.call('local_theme_lock_read', { pairing_id: pairingId, theme_id: themeId, identities: [light] }))
    expect(read.operation_id).toMatch(/^[a-f0-9]{64}$/); const before: { revision: number; identities: Array<{ effective: unknown; lock: unknown }> } = (await waitForOperation(client, String(read.operation_id), 'approved')).result as { revision: number; identities: Array<{ effective: unknown; lock: unknown }> }
    expect(before.identities[0]?.lock).toBeNull()
    const locked: Record<string, unknown> = await previewLock(page, client, { pairing_id: pairingId, theme_id: themeId, revision: before.revision, action: 'lock', changes: [{ identity: light }] }, 'approved')
    expect(locked.mutation_result).toMatchObject({ applied: [light], skipped: [] })
    const latest: Inventory = await readInventory(client, pairingId, themeId)
    const mixed: Record<string, unknown> = await previewLock(page, client, { pairing_id: pairingId, theme_id: themeId, revision: latest.revision, action: 'apply', changes: [{ identity: light, value: '#010203' }, { identity: dark, value: '#112233' }] }, 'approved')
    expect(mixed.mutation_result).toMatchObject({ applied: [dark], skipped: [{ identity: light, reason: 'locked' }] })
    const after: Inventory = await readInventory(client, pairingId, themeId)
    const protectedRead: ReturnType<typeof resultStatus> = resultStatus(await client.call('local_theme_lock_read', { pairing_id: pairingId, theme_id: themeId, identities: [light] }))
    const protectedResult: Record<string, unknown> = await waitForOperation(client, String(protectedRead.operation_id), 'approved')
    const protectedIdentities: Array<{ lock: unknown }> = (protectedResult.result as { identities: Array<{ lock: unknown }> }).identities
    expect(protectedIdentities[0]?.lock).toMatchObject({ identity: light, value: expect.any(String) })
  } finally { await closeSession(session) }
})

test('rejects unsafe lock payloads without mutation and supports cancellation', async ({ page }: { page: Page }): Promise<void> => {
  const session: Session = await startSession(page); const { client, pairingId, themeId }: Session = session
  try {
    const before: Inventory = session.inventory
    for (const changes of [
      [{ identity: 'theme.raw.";alert(1)//.color:light', value: '#010203' }],
      [{ identity: 'theme.customCss:shared', value: '<script>alert(1)</script>' }],
      [{ identity: 'theme.branding.lightLogo:shared', value: '../unsafe.png' }],
      [{ identity: 'foundation.surfaces.page:light', value: { '__proto__': 'polluted' } }],
    ] as Array<Array<Record<string, unknown>>>) {
      const response: Record<string, unknown> = resultStatus(await client.call('local_theme_lock_preview', { pairing_id: pairingId, theme_id: themeId, revision: before.revision, action: 'apply', changes }))
      expect(response.error ?? response.status).toBeTruthy()
    }
    const after: Inventory = await readInventory(client, pairingId, themeId)
    expect(after.inventory).toEqual(before.inventory)
    const cancel: Record<string, unknown> = resultStatus(await client.call('local_theme_lock_preview', { pairing_id: pairingId, theme_id: themeId, revision: after.revision, action: 'apply', changes: [{ identity: 'foundation.surfaces.page:light', value: '#010203' }] }))
    expect(cancel.operation_id).toMatch(/^[a-f0-9]{64}$/)
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Cancel import' }).click()
    expect((await waitForOperation(client, String(cancel.operation_id), 'rejected')).error_category).toBeTruthy()
  } finally { await closeSession(session) }
})

test('nullable branding and composite typography apply safely', async ({ page }: { page: Page }): Promise<void> => {
  test.setTimeout(360_000)
  const session: Session = await startSession(page); const { client, pairingId, themeId }: Session = session
  try {
    await page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation', { exact: true }).selectOption('enabled')
    let latest: Inventory = await readInventory(client, pairingId, themeId)
    const logo: string = 'theme.branding.lightLogo:shared'; const nav: string = 'theme.branding.topNavigation:shared'; const typography: string = 'theme.branding.brandTypography:shared'
    const asset: string = `${'a'.repeat(64)}/${'b'.repeat(40)}.png`
    let result: Record<string, unknown> = await previewLock(page, client, { pairing_id: pairingId, theme_id: themeId, revision: latest.revision, action: 'apply', changes: [{ identity: logo, value: asset }] }, 'approved')
    latest = await readInventory(client, pairingId, themeId)
    result = await previewLock(page, client, { pairing_id: pairingId, theme_id: themeId, revision: latest.revision, action: 'apply', changes: [{ identity: logo, value: null }] }, 'approved')
    expect(result.mutation_result).toMatchObject({ applied: [logo], skipped: [] })
    latest = await readInventory(client, pairingId, themeId)
    result = await previewLock(page, client, { pairing_id: pairingId, theme_id: themeId, revision: latest.revision, action: 'apply', changes: [{ identity: nav, value: null }] }, 'approved')
    expect(result.mutation_result).toMatchObject({ applied: [nav], skipped: [] })
    latest = await readInventory(client, pairingId, themeId)
    result = await previewLock(page, client, { pairing_id: pairingId, theme_id: themeId, revision: latest.revision, action: 'apply', changes: [{ identity: typography, value: { kind: 'curated', name: 'Inter', family: 'Inter', provider: 'google-fonts' } }] }, 'approved')
    latest = await readInventory(client, pairingId, themeId)
    result = await previewLock(page, client, { pairing_id: pairingId, theme_id: themeId, revision: latest.revision, action: 'lock', changes: [{ identity: typography }] }, 'approved')
    latest = await readInventory(client, pairingId, themeId)
    result = await previewLock(page, client, { pairing_id: pairingId, theme_id: themeId, revision: latest.revision, action: 'apply', changes: [{ identity: typography, value: { kind: 'custom', name: 'Brand Sans', family: 'Brand Sans' } }] }, 'approved')
    expect(result.mutation_result).toMatchObject({ ok: false, skipped: [{ identity: typography, reason: 'locked' }] })
    await page.getByLabel('Export actions').click(); const php: Promise<import('@playwright/test').Download> = page.waitForEvent('download'); await page.getByRole('button', { name: 'Export PanelProvider branding config' }).click(); expect(await readDownload(await php)).toContain('Inter')
    await page.getByLabel('Export actions').click(); const css: Promise<import('@playwright/test').Download> = page.waitForEvent('download'); await page.getByRole('button', { name: 'Download vanilla CSS' }).click(); expect(await readDownload(await css)).toContain('--ftb-palette-primary')
  } finally { await closeSession(session) }
})

test('valid preview becomes stale after a real UI edit', async ({ page }: { page: Page }): Promise<void> => {
  const session: Session = await startSession(page); const { client, pairingId, themeId }: Session = session
  try {
    const latest: Inventory = await readInventory(client, pairingId, themeId); const target: string = 'foundation.surfaces.page:dark'
    const response: ReturnType<typeof resultStatus> = resultStatus(await client.call('local_theme_lock_preview', { pairing_id: pairingId, theme_id: themeId, revision: latest.revision, action: 'apply', changes: [{ identity: target, value: '#445566' }] }))
    expect(response.operation_id).toMatch(/^[a-f0-9]{64}$/); await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 })
    await page.getByLabel('Primary color text').fill('#abcdef', { force: true })
    await page.getByLabel('Primary color text').evaluate((element: HTMLInputElement): void => { const setter: PropertyDescriptor['set'] = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set; if (!setter) throw new Error('HTMLInputElement value setter unavailable'); setter.call(element, '#abcdef'); element.dispatchEvent(new Event('input', { bubbles: true })); element.dispatchEvent(new Event('change', { bubbles: true })) })
    await page.getByRole('button', { name: 'Confirm import' }).click()
    const rejected: Awaited<ReturnType<typeof waitForOperation>> = await waitForOperation(client, String(response.operation_id), 'rejected'); expect(rejected.error_category).toBe('stale_revision')
    const read: ReturnType<typeof resultStatus> = resultStatus(await client.call('local_theme_lock_read', { pairing_id: pairingId, theme_id: themeId, identities: [target] })); const result: { identities: Array<{ effective: unknown }> } = (await waitForOperation(client, String(read.operation_id), 'approved')).result as { identities: Array<{ effective: unknown }> }
    expect(result.identities[0]?.effective).not.toBe('#445566')
  } finally { await closeSession(session) }
})

test('wrong stdio client cannot retrieve first client results', async ({ page }: { page: Page }): Promise<void> => {
  const session: Session = await startSession(page); const { client, pairingId, themeId }: Session = session
  const second: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    const operation: ReturnType<typeof resultStatus> = resultStatus(await client.call('local_theme_lock_inventory', { pairing_id: pairingId, theme_id: themeId })); expect(operation.operation_id).toMatch(/^[a-f0-9]{64}$/); await second.initialize()
    expect(resultStatus(await second.call('local_theme_operation_status', { operation_id: String(operation.operation_id) }))).toEqual({ error: 'pairing_required' })
  } finally { await second.close(); await closeSession(session) }
})
