import { expect, test, type Frame, type Locator, type Page } from '@playwright/test'
import { refreshFtb056Auth, switchFtb056Mode } from './support/ftb-056-text-fixture'
import { openFtb056McpSession, type Ftb056McpSession } from './support/ftb-056-text-mcp-fixture'
import { confirmIntent, discoverCapabilities, resultStatus, waitForOperation } from './support/density-mcp'
import { openNativeCharts } from './support/native-chart-fixture'
import { readNativeChart } from './support/chart-runtime'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway and local relay.')
test.setTimeout(240_000)

const lineSelector: string = '.fi-wi-chart [data-chart-type="line"] canvas'

test('chart type and series palettes round-trip through paired MCP discovery, confirmation, reads, modes and reset', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  try {
    const frame: Frame = await openNativeCharts(page)
    const linePanel: Locator = page.locator('[data-chart-inventory-key="appearance-line"]')
    await expect(linePanel).toBeVisible({ timeout: 30_000 })
    const discovery: Record<string, unknown> = await discoverCapabilities(session.client, session.pairingId)
    expect(discovery.chart_targets).toMatchObject({
      types: ['line', 'bar', 'pie', 'doughnut', 'polarArea', 'radar', 'scatter', 'bubble'],
      color_fields: ['background', 'border', 'pointBackground', 'pointBorder', 'hoverBackground', 'hoverBorder'],
      modes: ['light', 'dark'],
      actions: ['read', 'preview', 'set', 'reset'],
      requires_generated_integration: true,
    })
    expect((discovery.chart_targets as { keys: unknown[] }).keys).toEqual(expect.arrayContaining([
      expect.objectContaining({ chartKey: 'appearance-line', label: 'Native fallback appearance', type: 'line' }),
    ]))

    const typeTarget: Record<string, string> = { kind: 'chart', chartKey: 'appearance-line', property: 'type' }
    const seriesTarget: Record<string, unknown> = { kind: 'chart', chartKey: 'appearance-line', property: 'series', seriesIndex: 0, field: 'background' }
    const typeArgs: Record<string, unknown> = { pairing_id: session.pairingId, theme_id: session.themeId, target: typeTarget }
    const seriesArgs: Record<string, unknown> = { pairing_id: session.pairingId, theme_id: session.themeId, target: seriesTarget }
    expect(resultStatus(await session.client.call('local_theme_token_operation', { ...typeArgs, pairing_id: 'not-paired', action: 'set', value: 'bar' }))).toMatchObject({ error: 'pairing_required' })

    expect((await confirmIntent(page, session.client, { ...typeArgs, action: 'set', value: 'bar' }, false)).status).toBe('rejected')
    await expect(linePanel.getByRole('combobox', { name: 'Chart type for appearance-line', exact: true })).toHaveValue('')
    expect((await confirmIntent(page, session.client, { ...typeArgs, action: 'set', value: 'bar' }, true)).status).toBe('approved')
    await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, lineSelector)).type).toBe('bar')
    await expect(linePanel.getByRole('combobox', { name: 'Chart type for appearance-line', exact: true })).toHaveValue('bar')

    expect((await confirmIntent(page, session.client, { ...seriesArgs, action: 'set', mode: 'light', value: '#123abc' }, true)).status).toBe('approved')
    await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#123abc')
    expect((await confirmIntent(page, session.client, { ...seriesArgs, action: 'set', mode: 'dark', value: '#445566' }, true)).status).toBe('approved')
    await switchFtb056Mode(page, 'Dark')
    await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#445566')
    await switchFtb056Mode(page, 'Light')
    await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#123abc')

    async function read(args: Record<string, unknown>, mode?: string): Promise<Record<string, unknown>> {
      const operation: Record<string, unknown> = resultStatus(await session.client.call('local_theme_token_operation', { ...args, action: 'read', ...(mode ? { mode } : {}) }))
      const status: Record<string, unknown> = await waitForOperation(session.client, String(operation.operation_id), 'approved')
      const result: Record<string, unknown> = status.result as Record<string, unknown>
      return typeof result.json === 'string' ? JSON.parse(result.json) as Record<string, unknown> : result
    }
    expect(await read(seriesArgs, 'light')).toMatchObject({ read: { effective: '#123abc', mode: 'light' } })
    expect(await read(seriesArgs, 'dark')).toMatchObject({ read: { effective: '#445566', mode: 'dark' } })
    expect(await read(typeArgs)).toMatchObject({ read: { effective: 'bar', mode: 'shared' } })

    const invalid: Record<string, unknown> = resultStatus(await session.client.call('local_theme_token_operation', { ...seriesArgs, action: 'set', mode: 'light', value: 'red' }))
    await waitForOperation(session.client, String(invalid.operation_id), 'rejected')
    await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#123abc')

    expect((await confirmIntent(page, session.client, { ...seriesArgs, action: 'reset', mode: 'dark' }, true)).status).toBe('approved')
    expect(await read(seriesArgs, 'dark')).toMatchObject({ read: { effective: '#123abc', mode: 'dark' } })
    await switchFtb056Mode(page, 'Dark')
    await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#123abc')
    expect((await confirmIntent(page, session.client, { ...typeArgs, action: 'reset' }, true)).status).toBe('approved')
    await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, lineSelector)).type).toBe('line')
    await expect(linePanel.getByRole('combobox', { name: 'Chart type for appearance-line', exact: true })).toHaveValue('')
  } finally { await session.client.close() }
})
