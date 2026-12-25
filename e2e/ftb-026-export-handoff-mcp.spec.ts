import { expect, test, type Locator, type Page } from '@playwright/test'
import { refreshFtb056Auth } from './support/ftb-056-text-fixture'
import { openFtb056McpSession, type Ftb056McpSession } from './support/ftb-056-text-mcp-fixture'
import { resultStatus, waitForOperation } from './support/density-mcp'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway and relay')
test.setTimeout(180_000)

test('paired MCP handoff exports match the live UI outputs and preserve the draft', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  try {
    await page.getByRole('tab', { name: 'Branding', exact: true }).click()
    await page.getByLabel('App name', { exact: true }).fill('MCP Handoff Draft')
    await page.getByLabel('Logo height', { exact: true }).fill('3rem')
    await page.getByLabel('Content width', { exact: true }).selectOption('5xl')
    await page.getByLabel('Sidebar behavior', { exact: true }).selectOption('fully-collapsible')
    await page.getByLabel('Filament topbar visibility', { exact: true }).selectOption('disabled')
    await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
    await page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation', { exact: true }).selectOption('disabled')
    await page.getByRole('tab', { name: 'Icons', exact: true }).click()
    await page.getByLabel('Icon pack', { exact: true }).selectOption('solid')
    await page.getByLabel('Products semantic icon override', { exact: true }).selectOption('heroicon-o-cube')
    const saved: () => Promise<string | null> = (): Promise<string | null> => page.evaluate((): string | null => localStorage.getItem(`ftb-theme:${sessionStorage.getItem('ftb-theme-active')}`))
    await expect.poll(saved).toContain('MCP Handoff Draft')
    const before: string | null = await saved()
    const baseArgs: { pairing_id: string; theme_id: string } = { pairing_id: session.pairingId, theme_id: session.themeId }
    async function exportThroughMcp(format: string, extra: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
      const request: Record<string, unknown> = resultStatus(await session.client.call('local_theme_export', { ...baseArgs, format, ...extra }))
      expect(request).toMatchObject({ kind: 'export', status: 'pending' })
      const terminal: Record<string, unknown> = await waitForOperation(session.client, String(request.operation_id), 'approved')
      const envelope: Record<string, unknown> = terminal.result as Record<string, unknown>
      const parsed: Record<string, unknown> = JSON.parse(String(envelope.json)) as Record<string, unknown>
      expect(parsed.schemaVersion).toBe(11)
      expect(parsed.export).toBeInstanceOf(Object)
      return parsed.export as Record<string, unknown>
    }
    const snippet: Record<string, unknown> = await exportThroughMcp('panel-provider-snippet')
    expect(snippet).toMatchObject({ themeId: session.themeId, output: 'snippet', filename: 'filament-panel-provider-snippet.php' })
    expect(String(snippet.php)).toContain("->brandName('MCP Handoff Draft')")
    expect(String(snippet.php)).toContain('->topNavigation(false)')
    expect(String(snippet.php)).toContain('->topbar(false)')
    expect(String(snippet.php)).toContain('->icons([')
    expect(String(snippet.php)).not.toContain('ftb_branding')
    const example: Record<string, unknown> = await exportThroughMcp('panel-provider-example')
    expect(example).toMatchObject({ themeId: session.themeId, output: 'complete-example', filename: 'filament-admin-panel-provider-example.php' })
    expect(String(example.php)).toContain('class AdminPanelProvider extends PanelProvider')
    expect(String(example.php)).toContain('EXAMPLE ONLY')
    expect(String(example.php)).toContain("->brandName('MCP Handoff Draft')")
    const guidance: Record<string, unknown> = await exportThroughMcp('installation-guidance')
    expect(guidance).toMatchObject({ themeId: session.themeId, output: 'guidance', filename: 'filament-theme-installation-guidance.txt', syntax: 'vanilla', strategy: 'minimal' })
    expect(String(guidance.guidance)).toContain('Vanilla CSS')
    expect(String(guidance.guidance)).toContain('public/images/branding/')
    expect(String(guidance.guidance)).toContain('->topNavigation(false)')
    const tailwindGuidance: Record<string, unknown> = await exportThroughMcp('installation-guidance', { syntax: 'tailwind', strategy: 'fully-explicit' })
    expect(tailwindGuidance).toMatchObject({ themeId: session.themeId, output: 'guidance', syntax: 'tailwind', strategy: 'fully-explicit' })
    expect(String(tailwindGuidance.guidance)).toContain('Tailwind CSS 4')
    expect(String(tailwindGuidance.guidance)).toContain('Fully Explicit')

    await page.getByLabel('Export actions', { exact: true }).click()
    await page.getByRole('button', { name: 'Open export handoff', exact: true }).click()
    const dialog: Locator = page.getByRole('dialog', { name: 'Export handoff' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('radio', { name: /PanelProvider snippet/ })).toBeChecked()
    expect(await dialog.locator('[data-export-handoff-output="provider"]').textContent()).toBe(String(snippet.php))
    expect(await dialog.locator('[data-export-handoff-output="guidance"]').textContent()).toBe(String(guidance.guidance))
    await dialog.getByRole('radio', { name: /Complete AdminPanelProvider example/ }).click()
    expect(await dialog.locator('[data-export-handoff-output="provider"]').textContent()).toBe(String(example.php))
    await dialog.getByLabel('Export syntax', { exact: true }).selectOption('tailwind')
    await dialog.getByLabel('Export strategy', { exact: true }).selectOption('fully-explicit')
    await expect.poll(async (): Promise<string> => (await dialog.locator('[data-export-handoff-output="guidance"]').textContent()) ?? '').toBe(String(tailwindGuidance.guidance))
    await dialog.getByRole('button', { name: 'Close export handoff', exact: true }).click()
    await expect(dialog).toBeHidden()

    expect(resultStatus(await session.client.call('local_theme_export', { ...baseArgs, format: 'panel-provider-snippet', strategy: 'minimal' }))).toMatchObject({ error: 'invalid_export_options' })
    expect(resultStatus(await session.client.call('local_theme_export', { ...baseArgs, format: 'panel-provider-example', syntax: 'vanilla' }))).toMatchObject({ error: 'invalid_export_options' })
    expect(resultStatus(await session.client.call('local_theme_export', { ...baseArgs, format: 'installation-guidance', syntax: 'scss' }))).toMatchObject({ error: 'invalid_export_options' })
    expect(await saved()).toBe(before)
  } finally {
    await session.client.close()
  }
})
