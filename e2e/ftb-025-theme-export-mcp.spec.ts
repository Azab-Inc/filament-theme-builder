import { expect, test, type Page } from '@playwright/test'
import { refreshFtb056Auth } from './support/ftb-056-text-fixture'
import { openFtb056McpSession, type Ftb056McpSession } from './support/ftb-056-text-mcp-fixture'
import { resultStatus, waitForOperation } from './support/density-mcp'
import { composeLocalThemeCommand, startStdioMcpClient } from './support/stdio-mcp-client'
import { compileExportTailwind } from './support/theme-export-consumer'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway and relay')
test.setTimeout(180_000)

test('paired CSS export shares UI options and preserves canonical JSON without theme mutations', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  const saved: () => Promise<string | null> = (): Promise<string | null> => page.evaluate((): string | null => localStorage.getItem(`ftb-theme:${sessionStorage.getItem('ftb-theme-active')}`))
  try {
    await page.getByLabel('Chart line tension', { exact: true }).fill('0.25')
    const before: string | null = await saved()
    const args: { pairing_id: string; theme_id: string } = { pairing_id: session.pairingId, theme_id: session.themeId }
    for (const syntax of ['vanilla', 'tailwind'] as const) for (const strategy of ['minimal', 'fully-explicit'] as const) {
      const request: Record<string, unknown> = resultStatus(await session.client.call('local_theme_export', { ...args, format: syntax, strategy }))
      expect(request).toMatchObject({ kind: 'export', status: 'pending' })
      const terminal: Record<string, unknown> = await waitForOperation(session.client, String(request.operation_id), 'approved')
      const envelope: Record<string, unknown> = terminal.result as Record<string, unknown>
      const result: Record<string, unknown> = JSON.parse(String(envelope.json)) as Record<string, unknown>
      const exported: Record<string, unknown> = result.export as Record<string, unknown>
      expect(exported).toMatchObject({ themeId: session.themeId, syntax, strategy, errors: [], warnings: [] })
      const css: string = syntax === 'tailwind' ? compileExportTailwind(String(exported.css)) : String(exported.css)
      expect(css).toContain('--chart-line-tension: 0.25')
      await expect(page.getByRole('dialog', { name: 'Import preview', exact: true })).not.toBeVisible()
      expect(await saved()).toBe(before)
    }
    const canonical: Record<string, unknown> = resultStatus(await session.client.call('local_theme_export', args))
    const status: Record<string, unknown> = await waitForOperation(session.client, String(canonical.operation_id), 'approved')
    const document: Record<string, unknown> = JSON.parse(String((status.result as Record<string, unknown>).json)) as Record<string, unknown>
    expect(document.schemaVersion).toBe(11)
    expect(document.export).toBeUndefined()
    expect(document.overrides).toEqual([{ targetId: 'dashboard.chart', controlId: 'line-tension', scope: 'global', value: 0.25 }])
    expect(resultStatus(await session.client.call('local_theme_export', { ...args, format: 'json', strategy: 'fully-explicit' }))).toMatchObject({ error: 'invalid_export_options' })
    const unavailable: Record<string, unknown> = resultStatus(await session.client.call('local_theme_export', { ...args, theme_id: 'not-this-theme', format: 'tailwind', strategy: 'minimal' }))
    expect(await waitForOperation(session.client, String(unavailable.operation_id), 'rejected')).toMatchObject({ error_category: 'theme_unavailable' })
    expect(await saved()).toBe(before)
  } finally { await session.client.close() }
})

test('a different MCP process cannot export the paired browser draft', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  const other: Awaited<ReturnType<typeof startStdioMcpClient>> = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await other.initialize()
    expect(resultStatus(await other.call('local_theme_export', { pairing_id: session.pairingId, theme_id: session.themeId, format: 'tailwind', strategy: 'minimal' }))).toMatchObject({ error: 'pairing_required' })
  } finally { await other.close(); await session.client.close() }
})
