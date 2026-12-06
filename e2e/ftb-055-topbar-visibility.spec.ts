import { expect, test, type Browser, type BrowserContext, type Frame, type Locator, type Page } from '@playwright/test'
import { builderBaseUrl } from './urls'
import { resetBuilderStorage } from './support/reset-builder-storage'

test('controls the installed Filament host topbar independently with a draft-preserving tri-state control', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto(builderBaseUrl)
  await page.evaluate(resetBuilderStorage)
  await page.reload()
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  const topbar: Locator = page.getByLabel('Filament topbar visibility', { exact: true })

  await expect(topbar).toHaveValue('inherit')
  await topbar.selectOption('disabled')
  await expect(topbar).toHaveValue('disabled')
  await expect(page.getByLabel('App name', { exact: true })).toHaveValue('Filament Theme Builder')
  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await page.getByRole('tabpanel', { name: 'Foundations' }).getByLabel('Top navigation', { exact: true }).selectOption('enabled')
  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await expect(page.getByText('Top navigation may be unavailable while the Filament topbar is hidden.')).toBeVisible()
  await expect.poll((): string => page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))?.url() ?? '').toContain('ftb_branding=')
  const hiddenPreview: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
  await expect(hiddenPreview?.locator('.fi-topbar')).toBeHidden()

  await topbar.selectOption('enabled')
  await expect(topbar).toHaveValue('enabled')
  await expect.poll((): string => page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))?.url() ?? '').toContain('ftb_branding=')
  const visiblePreview: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
  await expect(visiblePreview?.locator('.fi-topbar')).toBeVisible()
})

test('keeps conflicting topbar drafts isolated across visitors and same-session tabs', async ({ browser }: { browser: Browser }): Promise<void> => {
  const contextA: BrowserContext = await browser.newContext()
  const contextB: BrowserContext = await browser.newContext()
  const pageA: Page = await contextA.newPage()
  const pageB: Page = await contextB.newPage()
  try {
    for (const currentPage: Page of [pageA, pageB]) {
      await currentPage.goto(builderBaseUrl)
      await currentPage.evaluate(resetBuilderStorage)
      await currentPage.reload()
      await currentPage.getByRole('tab', { name: 'Branding', exact: true }).click()
    }
    await pageA.getByLabel('Filament topbar visibility', { exact: true }).selectOption('disabled')
    await pageB.getByLabel('Filament topbar visibility', { exact: true }).selectOption('enabled')
    await expect(pageA.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('disabled')
    await expect(pageB.getByLabel('Filament topbar visibility', { exact: true })).toHaveValue('enabled')
    const tabA: Page = await contextA.newPage()
    const tabB: Page = await contextA.newPage()
    const frameA: string = pageA.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))?.url() ?? ''
    const frameB: string = pageB.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))?.url() ?? ''
    await tabA.goto(frameA)
    await tabB.goto(frameB)
    await expect(tabA.locator('.fi-topbar')).toBeHidden()
    await expect(tabB.locator('.fi-topbar')).toBeVisible()
    await tabA.reload()
    await tabB.reload()
    await expect(tabA.locator('.fi-topbar')).toBeHidden()
    await expect(tabB.locator('.fi-topbar')).toBeVisible()
  } finally {
    await contextA.close()
    await contextB.close()
  }
})
