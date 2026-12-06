import { expect, test, type Page, type BrowserContext, type Locator, type TestInfo } from '@playwright/test'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'

test('pairing ID can be copied and its countdown survives closing Tools', async ({ page, context }: { page: Page; context: BrowserContext }, testInfo: TestInfo): Promise<void> => {
  test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the real Compose relay.')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: builderBaseUrl })
  await page.addInitScript(resetBuilderStorage)
  await page.clock.install()
  await page.goto(builderBaseUrl)
  await page.getByLabel('Theme tools', { exact: true }).click()
  await page.getByRole('button', { name: 'Pair local client' }).click()
  const pairingId: string = await page.getByTestId('pairing-id').innerText()
  await page.getByRole('button', { name: 'Copy pairing ID' }).click()
  expect(await page.evaluate(async (): Promise<string> => navigator.clipboard.readText())).toBe(pairingId)
  await expect(page.getByRole('button', { name: 'Copy pairing ID' })).toHaveText('Copied')
  await page.screenshot({ path: testInfo.outputPath('pairing-copy-desktop.png') })
  const timer: Locator = page.getByRole('timer', { name: 'Pairing expiry' })
  const before: string = await timer.innerText()
  await page.getByLabel('Theme tools', { exact: true }).click()
  await page.clock.runFor(2_000)
  await page.getByLabel('Theme tools', { exact: true }).click()
  await expect(page.getByTestId('pairing-id')).toHaveText(pairingId)
  await expect(timer).not.toHaveText(before)
  await page.getByRole('button', { name: 'Approve pairing' }).click()
  await expect(page.getByRole('timer', { name: 'Pairing expiry' })).toContainText('Expires in')
  await expect(page.getByTestId('pairing-id')).toHaveText(pairingId)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Copy pairing ID' })).toBeVisible()
  const fits: boolean = await page.getByTestId('pairing-id').evaluate((element: HTMLElement): boolean => {
    const bounds: DOMRect = element.getBoundingClientRect()
    return bounds.left >= 0 && bounds.right <= window.innerWidth && element.scrollWidth <= element.clientWidth
  })
  expect(fits).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('pairing-copy-mobile.png') })
})
