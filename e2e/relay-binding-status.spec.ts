import { expect, test, type Page, type Route, type Response } from '@playwright/test'
import { builderBaseUrl } from './urls'
import { installBrowserRelayRoutes } from './support/browser-relay-routes'
import { resetBuilderStorage } from './support/reset-builder-storage'

test('a delayed client binding does not report a disconnected relay', async ({ page }: { page: Page }): Promise<void> => {
  test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the Compose gateway.')
  await page.addInitScript(resetBuilderStorage)
  await installBrowserRelayRoutes(page)
  let bound: boolean = false
  await page.route('**/local-theme/relay/sessions/{poll,heartbeat}', async (route: Route): Promise<void> => {
    if (!bound) return route.fulfill({ status: 403, headers: { 'X-FTB-Relay-Reason': 'process_unbound' }, json: { error: 'pairing_required' } })
    return route.fulfill({ json: route.request().url().endsWith('/poll') ? { version: 1, operations: [] } : { version: 1, status: 'alive' } })
  })
  await page.goto(builderBaseUrl)
  await page.getByText('Tools', { exact: true }).click()
  await page.getByRole('button', { name: 'Pair local client' }).click()
  const firstFailure: Promise<Response> = page.waitForResponse((response: Response): boolean => response.url().endsWith('/sessions/poll') && response.status() === 403)
  await page.getByRole('button', { name: 'Approve pairing' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'waiting for the client connection' })).toBeVisible()
  await firstFailure
  await expect(page.getByRole('status').filter({ hasText: 'Local relay disconnected or expired.' })).toHaveCount(0)
  bound = true
  await expect(page.getByRole('status').filter({ hasText: 'Local client connected.' })).toBeVisible({ timeout: 5_000 })
})

test('terminal relay binding failure clears credentials and gives a re-pair action', async ({ page }: { page: Page }): Promise<void> => {
  test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the Compose gateway.')
  await page.addInitScript(resetBuilderStorage)
  await installBrowserRelayRoutes(page)
  await page.route('**/local-theme/relay/sessions/{poll,heartbeat}', async (route: Route): Promise<void> => { await route.fulfill({ status: 403, json: { error: 'pairing_expired' } }) })
  await page.goto(builderBaseUrl)
  await page.getByText('Tools', { exact: true }).click()
  await page.getByRole('button', { name: 'Pair local client' }).click()
  await page.getByRole('button', { name: 'Approve pairing' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Credentials were cleared; pair again' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Pair local client' })).toBeVisible()
})
