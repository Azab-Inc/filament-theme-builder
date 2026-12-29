import { expect, test, type Frame, type Locator, type Page, type Download } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { composeBaseUrl } from './urls'
import { refreshFtb056Auth, resetFtb056Preview, switchFtb056Mode, gotoFtb056Frame } from './support/ftb-056-text-fixture'
import { openFtb056McpSession, type Ftb056McpSession } from './support/ftb-056-text-mcp-fixture'
import { confirmIntent, discoverCapabilities, resultStatus, waitForOperation } from './support/density-mcp'
import type { ModeLinkTarget } from '../builder/src/models/mode-link-target.model'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway.')
test.setTimeout(300_000)

test('variant editor isolates modes, reset, inheritance and portable CSS', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  await page.getByRole('tab', { name: 'Components', exact: true }).click()
  const component: Locator = page.getByLabel('Variant component', { exact: true })
  await expect(component).toBeVisible()
  await component.selectOption('button.primary')
  await page.getByLabel('Component variant', { exact: true }).selectOption('secondary')
  const input: Locator = page.getByLabel('Selected variant color', { exact: true })
  await expect(page.getByTestId('variant-value-source')).toContainText('Inherit')
  const frame: Frame = page.frame({ url: /\/demo\/admin/ })!
  await gotoFtb056Frame(frame, `${composeBaseUrl}/demo/admin/actions-showcase`)
  const outlined: Locator = frame.locator('.fi-btn.fi-outlined').first()
  const primary: Locator = frame.locator('.fi-btn.fi-color-primary:not(.fi-outlined)').first()
  await expect(outlined).toBeVisible()
  await expect(primary).toBeVisible()
  const nativePrimary: string = await primary.evaluate((element: Element): string => getComputedStyle(element).color)
  await input.fill('#123456')
  await expect(outlined).toHaveCSS('color', 'rgb(18, 52, 86)')
  await expect(primary).toHaveCSS('color', nativePrimary)
  await switchFtb056Mode(page, 'Dark')
  await expect(input).toHaveValue('#123456')
  await input.fill('#aabbcc')
  await expect(outlined).toHaveCSS('color', 'rgb(170, 187, 204)')
  await switchFtb056Mode(page, 'Light')
  await expect(input).toHaveValue('#123456')
  await expect(outlined).toHaveCSS('color', 'rgb(18, 52, 86)')
  await switchFtb056Mode(page, 'Dark')
  await page.getByRole('button', { name: 'Reset selected variant value', exact: true }).click()
  await expect(input).toHaveValue('#123456')
  await expect(page.getByTestId('variant-value-source')).toContainText('Inherit')
  await expect(outlined).toHaveCSS('color', 'rgb(18, 52, 86)')
  await page.getByLabel('Component variant', { exact: true }).selectOption('primary')
  await expect(input).not.toHaveValue('#123456')
  await input.fill('#112233')
  await expect(primary).toHaveCSS('color', 'rgb(17, 34, 51)')
  await expect(outlined).toHaveCSS('color', 'rgb(18, 52, 86)')
  await page.getByLabel('Component variant', { exact: true }).selectOption('secondary')
  await expect(input).toHaveValue('#123456')
  await page.getByLabel('Export actions', { exact: true }).click()
  const pendingDownload: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download vanilla CSS', exact: true }).click()
  const download: Download = await pendingDownload
  const css: string = await readFile((await download.path())!, 'utf8')
  expect(css).toContain('.fi-btn.fi-outlined { color: #123456 !important; }')
  expect(css).toContain('.fi-btn.fi-color-primary:not(.fi-outlined) { color: #112233 !important; }')
  expect(css).not.toMatch(/chart-type|dataset/)
  await component.scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'test-results/ftb-071-variant-editor.png', fullPage: true })
  expect((await input.boundingBox())!.width).toBeGreaterThan(80)
  await page.setViewportSize({ width: 390, height: 844 })
  await input.scrollIntoViewIfNeeded()
  expect((await input.boundingBox())!.width).toBeGreaterThan(80)
  await page.screenshot({ path: 'test-results/ftb-071-variant-editor-mobile.png', fullPage: true })
})

test('MCP discovers verified variants and confirms isolated edits and reset through the canonical domain', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  const target: ModeLinkTarget = { kind: 'semantic', targetId: 'button.primary', controlId: 'color', scope: 'variant', componentId: 'button', variantId: 'secondary' }
  try {
    expect(resultStatus(await session.client.call('local_theme_token_operation', { pairing_id: 'not-paired', action: 'discover' }))).toEqual({ error: 'pairing_required' })
    const discovery: Record<string, unknown> = await discoverCapabilities(session.client, session.pairingId)
    expect(discovery.component_inventory).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'dashboard.chart.series', coverageStatus: 'partial', selectors: ['.fi-wi-chart'], acceptance: 'verified' })]))
    expect(discovery.semantic_targets).toEqual(expect.arrayContaining([expect.objectContaining({ target })]))
    const args: Record<string, unknown> = { pairing_id: session.pairingId, theme_id: session.themeId, target }
    expect((await confirmIntent(page, session.client, { ...args, action: 'set', mode: 'light', value: '#123456' }, false)).status).toBe('rejected')
    expect((await confirmIntent(page, session.client, { ...args, action: 'set', mode: 'light', value: '#123456' }, true)).status).toBe('approved')
    expect((await confirmIntent(page, session.client, { ...args, action: 'set', mode: 'dark', value: '#aabbcc' }, true)).status).toBe('approved')
    async function read(mode: 'light' | 'dark'): Promise<Record<string, unknown>> {
      const pending: Record<string, unknown> = resultStatus(await session.client.call('local_theme_token_operation', { ...args, action: 'read', mode }))
      const status: Record<string, unknown> = await waitForOperation(session.client, String(pending.operation_id), 'approved')
      const result: Record<string, unknown> = status.result as Record<string, unknown>
      return typeof result.json === 'string' ? JSON.parse(result.json) as Record<string, unknown> : result
    }
    expect(await read('light')).toMatchObject({ read: { effective: '#123456', mode: 'light' } })
    expect(await read('dark')).toMatchObject({ read: { effective: '#aabbcc', mode: 'dark' } })
    expect((await confirmIntent(page, session.client, { ...args, action: 'reset', mode: 'dark' }, true)).status).toBe('approved')
    expect(await read('dark')).toMatchObject({ read: { effective: '#123456', mode: 'dark' } })
    expect(await read('light')).toMatchObject({ read: { effective: '#123456', mode: 'light' } })
  } finally { await session.client.close() }
})
