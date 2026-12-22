import { expect, test, type Page, type Locator } from '@playwright/test'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'
import { startStdioMcpClient } from './support/stdio-mcp-client'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the real Compose relay.')
import { journeyBudget } from './support/verification-timeouts'

for (const approve of [false, true]) {
  test(`closing Tools preserves ${approve ? 'approved waiting' : 'pending'} pairing until the client connects`, async ({ page }: { page: Page }): Promise<void> => {
    // The intentional 13-second expiry wait, real stdio startup and relay polls
    // share this journey budget; individual assertions and RPC limits are unchanged.
    test.setTimeout(journeyBudget.pairing)
    await page.addInitScript(resetBuilderStorage)
    await page.goto(builderBaseUrl)
    const tools: Locator = page.getByLabel('Theme tools', { exact: true })
    await tools.click()
    await page.getByRole('button', { name: 'Pair local client' }).click()
    const pairingId: string = await page.getByTestId('pairing-id').innerText()
    if (approve) await page.getByRole('button', { name: 'Approve pairing' }).click()
    await tools.click()
    await expect(page.getByTestId('pairing-id')).toBeHidden()
    await page.waitForTimeout(13_000)
    await tools.click()
    await expect(page.getByTestId('pairing-id')).toHaveText(pairingId)
    const client: Awaited<ReturnType<typeof startStdioMcpClient>> = await startStdioMcpClient()
    try {
      await client.initialize()
      if (!approve) {
        expect((await client.call('local_theme_pair', { pairing_id: pairingId })).structuredContent.status).toBe('pending')
        await page.getByRole('button', { name: 'Approve pairing' }).click()
      }
      await expect.poll(async (): Promise<unknown> => (await client.call('local_theme_pair', { pairing_id: pairingId })).structuredContent.status).toBe('approved')
      await tools.click()
      const operation: Awaited<ReturnType<typeof client.call>> = await client.call('local_theme_list', { pairing_id: pairingId })
      await expect.poll(async (): Promise<unknown> => (await client.call('local_theme_operation_status', { operation_id: operation.structuredContent.operation_id })).structuredContent.status).toBe('approved')
      await tools.click()
      await expect(page.getByTestId('pairing-id')).toHaveText(pairingId)
      await expect(page.getByRole('status').filter({ hasText: 'Local client connected.' })).toBeVisible()
      await page.getByRole('button', { name: 'Disconnect local client' }).click()
      await expect(page.getByTestId('pairing-id')).toHaveCount(0)
    } finally { await client.close() }
  })
}
