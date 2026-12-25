import { expect, test, type Locator, type Page } from '@playwright/test'
import { builderBaseUrl } from './urls'

test('toolbar keeps one primary action, a compact color trigger, and grouped exports', async ({ page }: { page: Page }): Promise<void> => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(builderBaseUrl)
  const toolbar: Locator = page.locator('[data-editor-header-controls]').first()

  await expect(toolbar.locator('.toolbar-primary-action')).toHaveCount(1)
  await expect(toolbar.getByRole('button', { name: 'Save theme' })).toBeVisible()
  await expect(toolbar.getByRole('button', { name: 'Choose Primary color from Tailwind palette' })).toBeVisible()
  await expect(page.locator('[data-inspector-status]')).toHaveClass(/sr-only/)

  await toolbar.getByLabel('Export actions', { exact: true }).click()
  const menu: Locator = page.locator('details').filter({ has: page.getByLabel('Export actions', { exact: true }) })
  await expect(menu.locator('.toolbar-menu__group-label')).toHaveText(['Handoff', 'Theme', 'Icons', 'Branding', 'Charts'])
  await expect(menu.getByRole('button', { name: 'Open export handoff' })).toBeVisible()
  await expect(menu.getByRole('button', { name: 'Export theme JSON' })).toBeVisible()
  await expect(menu.getByText('Download branding PHP')).toBeVisible()
  await expect(menu.getByRole('button', { name: 'Download chart PHP config' })).toBeVisible()
})

test('mobile header stays compact and does not overflow', async ({ page }: { page: Page }): Promise<void> => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(builderBaseUrl)
  const header: Locator = page.locator('.preview-shell__header')
  const headerBox: Awaited<ReturnType<Locator['boundingBox']>> = await header.boundingBox()
  expect(headerBox).not.toBeNull()
  expect(headerBox!.height).toBeLessThanOrEqual(140)

  const controlsBox: Awaited<ReturnType<Locator['boundingBox']>> = await page.locator('[data-editor-header-controls]').first().boundingBox()
  expect(controlsBox).not.toBeNull()
  expect(controlsBox!.height).toBeLessThanOrEqual(88)

  expect(await page.evaluate((): number => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
