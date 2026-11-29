import { expect, test, type Frame, type Locator, type Page } from '@playwright/test'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'

async function expectInstalledNavigation(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  const preview: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
  expect(preview).toBeDefined()
  await expect(preview?.locator('a[href*="/demo/admin"]:visible').first()).toBeVisible()
}

test('installed runtime navigation remains usable on desktop and mobile for inherited, enabled, and disabled modes', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto(builderBaseUrl)
  await page.evaluate(resetBuilderStorage)
  await page.reload()
  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()

  const topNavigation: Locator = page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation')
  await expect(topNavigation).toHaveValue('inherit')
  await expectInstalledNavigation(page, 1440)
  await expectInstalledNavigation(page, 390)

  await page.setViewportSize({ width: 1440, height: 900 })
  await topNavigation.selectOption('enabled')
  await expect(topNavigation).toHaveValue('enabled')
  await expectInstalledNavigation(page, 1440)
  await expectInstalledNavigation(page, 390)

  await page.setViewportSize({ width: 1440, height: 900 })
  await topNavigation.selectOption('disabled')
  await expect(topNavigation).toHaveValue('disabled')
  await expectInstalledNavigation(page, 1440)
  await expectInstalledNavigation(page, 390)

  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.getByRole('tab', { name: 'Branding', exact: true })).toBeVisible()
})
