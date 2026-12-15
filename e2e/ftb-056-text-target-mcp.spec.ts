import { expect, test, type Page } from '@playwright/test'
import { builderBaseUrl } from './urls'
import type { McpToolCallResult, StdioMcpClient } from './support/stdio-mcp-client.model'
import { composeLocalThemeCommand, startStdioMcpClient } from './support/stdio-mcp-client'
import { confirmIntent, discoverCapabilities, pairLocalClient, resultStatus, waitForOperation } from './support/density-mcp'
import { resetBuilderStorage } from './support/reset-builder-storage'

test.skip(process.env.COMPOSE_E2E !== '1', 'FTB-056 MCP text targets require the isolated Compose gateway.')
test.setTimeout(300_000)

type ReadEnvelope = { read: { effective: unknown; provenance: string; mode: string } }
type LockInventoryEntry = { identity: string; value: unknown; locked: boolean }

function structured(result: McpToolCallResult): Record<string, unknown> {
  return resultStatus(result)
}

async function activeThemeId(page: Page): Promise<string> {
  return page.evaluate((): string => sessionStorage.getItem('ftb-theme-active') ?? '')
}

async function readTextTarget(client: StdioMcpClient, pairingId: string, themeId: string, targetId: string, mode: 'light' | 'dark'): Promise<ReadEnvelope> {
  const pending: Record<string, unknown> = structured(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'read', theme_id: themeId, target: { kind: 'semantic', targetId, controlId: 'color', scope: 'global' }, mode }))
  const status: Record<string, unknown> = await waitForOperation(client, String(pending.operation_id), 'approved')
  const result: Record<string, unknown> = status.result as Record<string, unknown>
  const envelope: Record<string, unknown> = typeof result.json === 'string' ? JSON.parse(result.json) as Record<string, unknown> : result
  return envelope as unknown as ReadEnvelope
}

test('MCP exposes bounded form Tabs text target with light and dark reads', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    const pairingId: string = await pairLocalClient(page, client)
    const themeId: string = await activeThemeId(page)
    const discovery: Record<string, unknown> = await discoverCapabilities(client, pairingId)
    expect(discovery.semantic_targets).toEqual(expect.arrayContaining([
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'form.layout.tabs', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'form.layout.text', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
    ]))
    expect((await readTextTarget(client, pairingId, themeId, 'form.layout.tabs', 'light')).read.mode).toBe('light')
    expect((await readTextTarget(client, pairingId, themeId, 'form.layout.tabs', 'dark')).read.mode).toBe('dark')
    expect((await readTextTarget(client, pairingId, themeId, 'form.layout.text', 'light')).read.mode).toBe('light')
    expect((await readTextTarget(client, pairingId, themeId, 'form.layout.text', 'dark')).read.mode).toBe('dark')
  } finally {
    await client.close()
  }
})

test('MCP exposes the native table header-cell text target', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    const pairingId: string = await pairLocalClient(page, client)
    const themeId: string = await activeThemeId(page)
    const discovery: Record<string, unknown> = await discoverCapabilities(client, pairingId)
    expect(discovery.semantic_targets).toEqual(expect.arrayContaining([
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'table.header-cell', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
    ]))
    expect((await readTextTarget(client, pairingId, themeId, 'table.header-cell', 'light')).read.mode).toBe('light')
    expect((await readTextTarget(client, pairingId, themeId, 'table.header-cell', 'dark')).read.mode).toBe('dark')
  } finally {
    await client.close()
  }
})

test('MCP exposes native color-picker, unordered-list, wizard, and section text targets', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    const pairingId: string = await pairLocalClient(page, client)
    const themeId: string = await activeThemeId(page)
    const discovery: Record<string, unknown> = await discoverCapabilities(client, pairingId)
    const semanticTargets: Array<Record<string, unknown>> = discovery.semantic_targets as Array<Record<string, unknown>>
    for (const targetId of ['form.control.color-picker', 'form.layout.unordered-list', 'form.layout.wizard', 'form.section']) {
      expect(semanticTargets).toEqual(expect.arrayContaining([
        expect.objectContaining({ target: { kind: 'semantic', targetId, controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      ]))
      expect((await readTextTarget(client, pairingId, themeId, targetId, 'light')).read.mode).toBe('light')
      expect((await readTextTarget(client, pairingId, themeId, targetId, 'dark')).read.mode).toBe('dark')
    }
  } finally {
    await client.close()
  }
})

test('MCP exposes native infolist key-value, repeatable, login, and profile-menu text targets', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    const pairingId: string = await pairLocalClient(page, client)
    const themeId: string = await activeThemeId(page)
    const discovery: Record<string, unknown> = await discoverCapabilities(client, pairingId)
    const semanticTargets: Array<Record<string, unknown>> = discovery.semantic_targets as Array<Record<string, unknown>>
    for (const targetId of ['infolist.entry.key-value', 'infolist.entry.repeatable', 'navigation.login', 'navigation.profile-menu']) {
      expect(semanticTargets).toEqual(expect.arrayContaining([
        expect.objectContaining({ target: { kind: 'semantic', targetId, controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      ]))
      expect((await readTextTarget(client, pairingId, themeId, targetId, 'light')).read.mode).toBe('light')
      expect((await readTextTarget(client, pairingId, themeId, targetId, 'dark')).read.mode).toBe('dark')
    }
  } finally {
    await client.close()
  }
})

test('MCP exposes populated global-search result text targets with mode reads', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    const pairingId: string = await pairLocalClient(page, client)
    const themeId: string = await activeThemeId(page)
    const discovery: Record<string, unknown> = await discoverCapabilities(client, pairingId)
    const semanticTargets: Array<Record<string, unknown>> = discovery.semantic_targets as Array<Record<string, unknown>>
    for (const targetId of ['navigation.global-search.result-heading', 'navigation.global-search.result-details', 'navigation.global-search.result-detail-label', 'navigation.global-search.result-detail-value']) {
      expect(semanticTargets).toEqual(expect.arrayContaining([
        expect.objectContaining({ target: { kind: 'semantic', targetId, controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      ]))
      expect((await readTextTarget(client, pairingId, themeId, targetId, 'light')).read.mode).toBe('light')
      expect((await readTextTarget(client, pairingId, themeId, targetId, 'dark')).read.mode).toBe('dark')
    }
  } finally {
    await client.close()
  }
})

test('MCP exposes modal footer-slot and limited image-count text targets', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    const pairingId: string = await pairLocalClient(page, client)
    const themeId: string = await activeThemeId(page)
    const discovery: Record<string, unknown> = await discoverCapabilities(client, pairingId)
    expect(discovery.semantic_targets).toEqual(expect.arrayContaining([
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'modal.footer', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'table.cell.image', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
    ]))
    expect((await readTextTarget(client, pairingId, themeId, 'modal.footer', 'light')).read.mode).toBe('light')
    expect((await readTextTarget(client, pairingId, themeId, 'table.cell.image', 'dark')).read.mode).toBe('dark')
  } finally {
    await client.close()
  }
})

test('MCP Checkbox, MarkdownEditor, RichEditor, OneTimeCode, ModalTableSelect, and Slider text targets support discovery, read, set, and mode isolation', async ({ page }: { page: Page }): Promise<void> => {
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    const pairingId: string = await pairLocalClient(page, client)
    const themeId: string = await activeThemeId(page)
    const discovery: Record<string, unknown> = await discoverCapabilities(client, pairingId)
    const semanticTargets: Array<Record<string, unknown>> = discovery.semantic_targets as Array<Record<string, unknown>>
    expect(semanticTargets).toEqual(expect.arrayContaining([
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'form.control.checkbox', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'form.control.markdown-editor', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'form.control.rich-editor', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'form.control.one-time-code', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'form.control.modal-table-select', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'form.control.slider', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'form.control.tags-input', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'form.layout.repeater', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
      expect.objectContaining({ target: { kind: 'semantic', targetId: 'form.layout.tabs', controlId: 'color', scope: 'global' }, actions: ['read', 'preview', 'set', 'reset'] }),
    ]))
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.checkbox', 'light')).read.mode).toBe('light')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.checkbox', 'dark')).read.mode).toBe('dark')
    const lightSet: Record<string, unknown> = await confirmIntent(page, client, {
      pairing_id: pairingId,
      action: 'set',
      theme_id: themeId,
      target: { kind: 'semantic', targetId: 'form.control.checkbox', controlId: 'color', scope: 'global' },
      mode: 'light',
      value: '#be123c',
    }, true)
    const darkSet: Record<string, unknown> = await confirmIntent(page, client, {
      pairing_id: pairingId,
      action: 'set',
      theme_id: themeId,
      target: { kind: 'semantic', targetId: 'form.control.checkbox', controlId: 'color', scope: 'global' },
      mode: 'dark',
      value: '#2563eb',
    }, true)
    expect(lightSet.status).toBe('approved')
    expect(darkSet.status).toBe('approved')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.checkbox', 'light')).read.effective).toBe('#be123c')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.checkbox', 'dark')).read.effective).toBe('#2563eb')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.markdown-editor', 'light')).read.mode).toBe('light')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.markdown-editor', 'dark')).read.mode).toBe('dark')
    const markdownLightSet: Record<string, unknown> = await confirmIntent(page, client, {
      pairing_id: pairingId,
      action: 'set',
      theme_id: themeId,
      target: { kind: 'semantic', targetId: 'form.control.markdown-editor', controlId: 'color', scope: 'global' },
      mode: 'light',
      value: '#be123c',
    }, true)
    const markdownDarkSet: Record<string, unknown> = await confirmIntent(page, client, {
      pairing_id: pairingId,
      action: 'set',
      theme_id: themeId,
      target: { kind: 'semantic', targetId: 'form.control.markdown-editor', controlId: 'color', scope: 'global' },
      mode: 'dark',
      value: '#2563eb',
    }, true)
    expect(markdownLightSet.status).toBe('approved')
    expect(markdownDarkSet.status).toBe('approved')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.markdown-editor', 'light')).read.effective).toBe('#be123c')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.markdown-editor', 'dark')).read.effective).toBe('#2563eb')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.rich-editor', 'light')).read.mode).toBe('light')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.rich-editor', 'dark')).read.mode).toBe('dark')
    const richLightSet: Record<string, unknown> = await confirmIntent(page, client, {
      pairing_id: pairingId,
      action: 'set',
      theme_id: themeId,
      target: { kind: 'semantic', targetId: 'form.control.rich-editor', controlId: 'color', scope: 'global' },
      mode: 'light',
      value: '#be123c',
    }, true)
    const richDarkSet: Record<string, unknown> = await confirmIntent(page, client, {
      pairing_id: pairingId,
      action: 'set',
      theme_id: themeId,
      target: { kind: 'semantic', targetId: 'form.control.rich-editor', controlId: 'color', scope: 'global' },
      mode: 'dark',
      value: '#2563eb',
    }, true)
    expect(richLightSet.status).toBe('approved')
    expect(richDarkSet.status).toBe('approved')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.rich-editor', 'light')).read.effective).toBe('#be123c')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.rich-editor', 'dark')).read.effective).toBe('#2563eb')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.one-time-code', 'light')).read.mode).toBe('light')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.one-time-code', 'dark')).read.mode).toBe('dark')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.modal-table-select', 'light')).read.mode).toBe('light')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.modal-table-select', 'dark')).read.mode).toBe('dark')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.slider', 'light')).read.mode).toBe('light')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.slider', 'dark')).read.mode).toBe('dark')
    const oneTimeCodeLightSet: Record<string, unknown> = await confirmIntent(page, client, {
      pairing_id: pairingId,
      action: 'set',
      theme_id: themeId,
      target: { kind: 'semantic', targetId: 'form.control.one-time-code', controlId: 'color', scope: 'global' },
      mode: 'light',
      value: '#be123c',
    }, true)
    const oneTimeCodeDarkSet: Record<string, unknown> = await confirmIntent(page, client, {
      pairing_id: pairingId,
      action: 'set',
      theme_id: themeId,
      target: { kind: 'semantic', targetId: 'form.control.one-time-code', controlId: 'color', scope: 'global' },
      mode: 'dark',
      value: '#2563eb',
    }, true)
    expect(oneTimeCodeLightSet.status).toBe('approved')
    expect(oneTimeCodeDarkSet.status).toBe('approved')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.one-time-code', 'light')).read.effective).toBe('#be123c')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.one-time-code', 'dark')).read.effective).toBe('#2563eb')
    const modalTableSelectLightSet: Record<string, unknown> = await confirmIntent(page, client, {
      pairing_id: pairingId,
      action: 'set',
      theme_id: themeId,
      target: { kind: 'semantic', targetId: 'form.control.modal-table-select', controlId: 'color', scope: 'global' },
      mode: 'light',
      value: '#be123c',
    }, true)
    expect(modalTableSelectLightSet.status).toBe('approved')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.modal-table-select', 'light')).read.effective).toBe('#be123c')
    const sliderLightSet: Record<string, unknown> = await confirmIntent(page, client, {
      pairing_id: pairingId,
      action: 'set',
      theme_id: themeId,
      target: { kind: 'semantic', targetId: 'form.control.slider', controlId: 'color', scope: 'global' },
      mode: 'light',
      value: '#be123c',
    }, true)
    expect(sliderLightSet.status).toBe('approved')
    expect((await readTextTarget(client, pairingId, themeId, 'form.control.slider', 'light')).read.effective).toBe('#be123c')
  } finally {
    await client.close()
  }
})
