import { expect, test, type Page } from '@playwright/test'
import { refreshFtb056Auth } from './support/ftb-056-text-fixture'
import { openFtb056McpSession, type Ftb056McpSession } from './support/ftb-056-text-mcp-fixture'
import { confirmIntent, discoverCapabilities, resultStatus, waitForOperation } from './support/density-mcp'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway and local relay.')
test.setTimeout(180_000)

test('numeric chart MCP values require pairing and confirmation and preserve independent modes', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  const session: Ftb056McpSession = await openFtb056McpSession(page)
  const target: Record<string, string> = { kind: 'semantic', targetId: 'dashboard.chart', controlId: 'line-tension', scope: 'global' }
  const args: Record<string, unknown> = { pairing_id: session.pairingId, theme_id: session.themeId, target }
  try {
    expect(resultStatus(await session.client.call('local_theme_token_operation', { ...args, pairing_id: 'not-paired', action: 'set', value: 0.5 }))).toMatchObject({ error: 'pairing_required' })
    expect((await discoverCapabilities(session.client, session.pairingId)).semantic_targets).toEqual(expect.arrayContaining([expect.objectContaining({ target, type: 'number', constraints: { min: 0, max: 1 } })]))
    expect((await confirmIntent(page, session.client, { ...args, action: 'set', mode: 'light', value: 0.25 }, false)).status).toBe('rejected')
    await expect(page.getByLabel('Chart line tension', { exact: true })).toHaveValue('0')
    expect((await confirmIntent(page, session.client, { ...args, action: 'set', mode: 'light', value: 0.25 }, true)).status).toBe('approved')
    expect((await confirmIntent(page, session.client, { ...args, action: 'set', mode: 'dark', value: 0.75 }, true)).status).toBe('approved')
    async function read(mode: string): Promise<Record<string, unknown>> {
      const operation: Record<string, unknown> = resultStatus(await session.client.call('local_theme_token_operation', { ...args, action: 'read', mode }))
      const status: Record<string, unknown> = await waitForOperation(session.client, String(operation.operation_id), 'approved')
      const result: Record<string, unknown> = status.result as Record<string, unknown>
      return typeof result.json === 'string' ? JSON.parse(result.json) as Record<string, unknown> : result
    }
    expect(await read('light')).toMatchObject({ read: { effective: 0.25 } })
    expect(await read('dark')).toMatchObject({ read: { effective: 0.75 } })
    expect((await confirmIntent(page, session.client, { ...args, action: 'reset', mode: 'dark' }, true)).status).toBe('approved')
    expect(await read('dark')).toMatchObject({ read: { effective: 0.25 } })
    expect(await read('light')).toMatchObject({ read: { effective: 0.25 } })
  } finally { await session.client.close() }
})
