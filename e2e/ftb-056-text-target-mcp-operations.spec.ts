import { expect, test, type Locator, type Page } from '@playwright/test'
import type { McpToolCallResult } from './support/stdio-mcp-client.model'
import { confirmIntent, discoverCapabilities, resultStatus, waitForOperation } from './support/density-mcp'
import { openFtb056McpSession, type Ftb056McpSession } from './support/ftb-056-text-mcp-fixture'

test.skip(process.env.COMPOSE_E2E !== '1', 'FTB-056 MCP text targets require the isolated Compose gateway.')
test.setTimeout(300_000)

type ReadEnvelope = { read: { effective: unknown; provenance: string; mode: string } }
type LockInventoryEntry = { identity: string; value: unknown; locked: boolean }

function structured(result: McpToolCallResult): Record<string, unknown> {
  return resultStatus(result)
}

async function readTextTarget(session: Ftb056McpSession, targetId: string, mode: 'light' | 'dark'): Promise<ReadEnvelope> {
  const pending: Record<string, unknown> = structured(await session.client.call('local_theme_token_operation', { pairing_id: session.pairingId, action: 'read', theme_id: session.themeId, target: { kind: 'semantic', targetId, controlId: 'color', scope: 'global' }, mode }))
  const status: Record<string, unknown> = await waitForOperation(session.client, String(pending.operation_id), 'approved')
  const result: Record<string, unknown> = status.result as Record<string, unknown>
  const envelope: Record<string, unknown> = typeof result.json === 'string' ? JSON.parse(result.json) as Record<string, unknown> : result
  return envelope as unknown as ReadEnvelope
}

const discoveryTargets: readonly string[] = [
  'modal.content', 'modal.heading', 'modal.footer', 'notification.item', 'notification.success.item', 'dashboard.chart', 'dashboard.stats', 'dashboard.table', 'table.cell.text', 'table.cell.image', 'table.header', 'table.header-cell', 'infolist.entry.text', 'infolist.entry.key-value', 'infolist.entry.repeatable', 'action.button', 'button.primary', 'button.secondary', 'form.control.select', 'form.control.radio', 'form.control.date', 'form.control.file-upload', 'form.control.key-value', 'form.control.checkbox-list', 'form.control.code-editor', 'form.control.checkbox', 'form.field', 'form.field.help', 'form.layout.actions', 'form.layout.callout', 'form.layout.empty-state', 'form.control.textarea', 'form.control.toggle-buttons', 'form.control.toggle', 'form.validation.error', 'form.control.text', 'navigation.sidebar-label', 'navigation.sidebar-badge', 'navigation.global-search', 'navigation.login', 'navigation.profile-menu', 'form.layout.fieldset', 'form.layout.form', 'form.layout.fused-group', 'form.layout.grid',
]

test('MCP text-target discovery and pairing authorization are bounded', async ({ page }: { page: Page }): Promise<void> => {
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  try {
    expect(structured(await session.client.call('local_theme_token_operation', { pairing_id: 'not-the-paired-client', action: 'read', theme_id: session.themeId, target: { kind: 'semantic', targetId: 'modal.content', controlId: 'color', scope: 'global' }, mode: 'light' }))).toEqual({ error: 'pairing_required' })
    const discovery: Record<string, unknown> = await discoverCapabilities(session.client, session.pairingId)
    const semanticTargets: Array<Record<string, unknown>> = discovery.semantic_targets as Array<Record<string, unknown>>
    for (const targetId of discoveryTargets) {
      expect(semanticTargets).toEqual(expect.arrayContaining([
        expect.objectContaining({ target: { kind: 'semantic', targetId, controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      ]))
    }
  } finally {
    await session.client.close()
  }
})

test('MCP text-target reads preserve light/dark mode envelopes across families', async ({ page }: { page: Page }): Promise<void> => {
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  try {
    const readTargets: readonly string[] = ['modal.content', 'modal.heading', 'modal.footer', 'notification.success.item', 'dashboard.stats', 'dashboard.table', 'table.cell.text', 'table.cell.image', 'table.header', 'table.header-cell', 'infolist.entry.text', 'action.button', 'button.primary', 'button.secondary', 'dashboard.chart', 'form.control.select', 'form.control.textarea', 'form.control.toggle-buttons', 'form.control.toggle', 'form.validation.error', 'form.control.radio', 'form.control.date', 'form.control.file-upload', 'form.control.key-value', 'form.control.checkbox-list', 'form.control.code-editor', 'form.field', 'form.field.help', 'form.layout.actions', 'form.layout.callout', 'form.layout.empty-state', 'form.control.text', 'navigation.sidebar-label', 'navigation.sidebar-badge', 'navigation.global-search', 'form.layout.fieldset', 'form.layout.form', 'form.layout.fused-group', 'form.layout.grid']
    for (const targetId of readTargets) {
      expect((await readTextTarget(session, targetId, 'light')).read.mode).toBe('light')
      expect((await readTextTarget(session, targetId, 'dark')).read.mode).toBe('dark')
    }
  } finally {
    await session.client.close()
  }
})

test('MCP text-target consent, set, reset, and mode isolation preserve sparse values', async ({ page }: { page: Page }): Promise<void> => {
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  try {
    const set: (targetId: string, mode: 'light' | 'dark', value: string) => Promise<Record<string, unknown>> = async (targetId: string, mode: 'light' | 'dark', value: string): Promise<Record<string, unknown>> => confirmIntent(page, session.client, { pairing_id: session.pairingId, action: 'set', theme_id: session.themeId, target: { kind: 'semantic', targetId, controlId: 'color', scope: 'global' }, mode, value }, true)
    expect((await set('modal.content', 'light', '#be123c')).status).toBe('approved')
    expect((await set('modal.content', 'dark', '#2563eb')).status).toBe('approved')
    expect((await readTextTarget(session, 'modal.content', 'light')).read.effective).toBe('#be123c')
    expect((await readTextTarget(session, 'modal.content', 'dark')).read.effective).toBe('#2563eb')
    expect((await set('form.control.checkbox-list', 'light', '#be123c')).status).toBe('approved')
    expect((await set('form.control.checkbox-list', 'dark', '#2563eb')).status).toBe('approved')
    expect((await readTextTarget(session, 'form.control.checkbox-list', 'light')).read.effective).toBe('#be123c')
    expect((await readTextTarget(session, 'form.control.checkbox-list', 'dark')).read.effective).toBe('#2563eb')
    const reset: Record<string, unknown> = await confirmIntent(page, session.client, { pairing_id: session.pairingId, action: 'reset', theme_id: session.themeId, target: { kind: 'semantic', targetId: 'modal.content', controlId: 'color', scope: 'global' }, mode: 'dark' }, true)
    expect(reset.status).toBe('approved')
    expect((await readTextTarget(session, 'modal.content', 'dark')).read.effective).toBe('#be123c')
    expect((await readTextTarget(session, 'modal.content', 'light')).read.effective).toBe('#be123c')
  } finally {
    await session.client.close()
  }
})

test('MCP set confirmation rejects a stale revision after a real UI edit', async ({ page }: { page: Page }): Promise<void> => {
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  try {
    const pending: Record<string, unknown> = structured(await session.client.call('local_theme_token_operation', { pairing_id: session.pairingId, action: 'set', theme_id: session.themeId, target: { kind: 'semantic', targetId: 'modal.content', controlId: 'color', scope: 'global' }, mode: 'light', value: '#445566' }))
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 })
    const editor: Locator = page.locator('input[aria-label="Product name global text color"]')
    await editor.evaluate((element: HTMLInputElement): void => {
      const setter: PropertyDescriptor['set'] | undefined = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      if (!setter) throw new Error('HTMLInputElement value setter unavailable')
      setter.call(element, '#abcdef')
      element.dispatchEvent(new Event('input', { bubbles: true }))
      element.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await page.getByRole('button', { name: 'Confirm import' }).click()
    const rejected: Record<string, unknown> = await waitForOperation(session.client, String(pending.operation_id), 'rejected')
    expect(rejected.error_category).toBe('stale_revision')
  } finally {
    await session.client.close()
  }
})
