import { expect, test, type Locator, type Page } from '@playwright/test'
import type { StdioMcpClient } from './support/stdio-mcp-client.model'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import { composeLocalThemeCommand, startStdioMcpClient } from './support/stdio-mcp-client'
import { confirmIntent, pairLocalClient, resultStatus, waitForOperation } from './support/density-mcp'

test.skip(process.env.COMPOSE_E2E !== '1', 'FTB-088 MCP requires the isolated Compose gateway.')

test('MCP top-navigation draft is discovered, validated, previewed, confirmed, reset, and exported', async ({ page }: { page: Page }): Promise<void> => {
  test.setTimeout(180_000)
  const client: StdioMcpClient = await startStdioMcpClient(composeLocalThemeCommand)
  try {
    await client.initialize()
    expect(resultStatus(await client.call('local_theme_token_operation', { pairing_id: 'unauthorized', action: 'discover' }))).toEqual({ error: 'pairing_required' })
    await page.goto(builderBaseUrl)
    await page.evaluate(resetBuilderStorage)
    await page.reload()
    const pairingId: string = await pairLocalClient(page, client)
    const discovery: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'discover' }))
    expect(discovery.target_kinds).toEqual(expect.arrayContaining(['panel-branding']))
    expect(discovery.panel_branding_targets).toEqual([{ setting: 'topNavigation', values: [null, true, false], actions: ['read', 'preview', 'set', 'reset'] }])

    const topNavigation: Locator = page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation')
    await page.getByRole('tab', { name: 'Foundations', exact: true }).click({ force: true })
    const unchanged: string = await topNavigation.inputValue()
    const invalidOperation: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'set', target: { kind: 'panel-branding', setting: 'topNavigation' }, value: 'invalid' }))
    await waitForOperation(client, String(invalidOperation.operation_id), 'rejected')
    await expect(topNavigation).toHaveValue(unchanged)

    await confirmIntent(page, client, { pairing_id: pairingId, action: 'set', target: { kind: 'panel-branding', setting: 'topNavigation' }, value: true }, false)
    await expect(topNavigation).toHaveValue('inherit')
    const setOperation: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'set', target: { kind: 'panel-branding', setting: 'topNavigation' }, value: true }))
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Confirm import' }).click()
    await waitForOperation(client, String(setOperation.operation_id), 'approved')
    await expect(topNavigation).toHaveValue('enabled')
    const themeId: string = await page.evaluate((): string => localStorage.getItem('ftb-theme-active') ?? '')
    const readTrue: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'read', target: { kind: 'panel-branding', setting: 'topNavigation' }, theme_id: themeId }))
    const trueResult: Record<string, unknown> = await waitForOperation(client, String(readTrue.operation_id), 'approved')
    expect(String((trueResult.result as Record<string, unknown>)?.json ?? '')).toContain('"topNavigation":true')

    const disableOperation: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'set', target: { kind: 'panel-branding', setting: 'topNavigation' }, value: false }))
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Confirm import' }).click()
    await waitForOperation(client, String(disableOperation.operation_id), 'approved')
    await expect(topNavigation).toHaveValue('disabled')
    await expect(page.getByRole('tab', { name: 'Branding', exact: true })).toBeVisible()
    const readFalse: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'read', target: { kind: 'panel-branding', setting: 'topNavigation' }, theme_id: themeId }))
    const falseResult: Record<string, unknown> = await waitForOperation(client, String(readFalse.operation_id), 'approved')
    expect(String((falseResult.result as Record<string, unknown>)?.json ?? '')).toContain('"topNavigation":false')

    const staleOperation: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'set', target: { kind: 'panel-branding', setting: 'topNavigation' }, value: true }))
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible({ timeout: 20_000 })
    await page.getByLabel('App name').evaluate((input: HTMLInputElement): void => {
      input.value = 'Stale local edit'
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await page.getByRole('button', { name: 'Confirm import' }).click()
    await expect(page.getByRole('alert')).toContainText(/stale/i)
    await expect.poll(async (): Promise<unknown> => resultStatus(await client.call('local_theme_operation_status', { operation_id: staleOperation.operation_id })).status).toBe('rejected')
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(page.getByRole('tab', { name: 'Foundations', exact: true })).toBeVisible()
    await page.getByRole('tab', { name: 'Foundations', exact: true }).click({ force: true })
    await expect(page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation')).toHaveValue('disabled')

    await confirmIntent(page, client, { pairing_id: pairingId, action: 'reset', target: { kind: 'panel-branding', setting: 'topNavigation' } }, true)
    await expect(topNavigation).toHaveValue('inherit')
    const readReset: Record<string, unknown> = resultStatus(await client.call('local_theme_token_operation', { pairing_id: pairingId, action: 'read', target: { kind: 'panel-branding', setting: 'topNavigation' }, theme_id: themeId }))
    const resetResult: Record<string, unknown> = await waitForOperation(client, String(readReset.operation_id), 'approved')
    expect(String((resetResult.result as Record<string, unknown>)?.json ?? '')).toContain('"topNavigation":null')
  } finally {
    await client.close()
  }
})
