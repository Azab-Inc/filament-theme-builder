import { expect, test, type Locator, type Page } from '@playwright/test'

test('locks the light page surface with an accessible left-side control and freezes preview output', async ({ page }: { page: Page }): Promise<void> => {
  await page.goto('/')

  const field: Locator = page.locator('#page-surface')
  const lock: Locator = page.getByRole('button', { name: 'Lock page surface light' })
  await expect(lock).toBeVisible()
  await expect(lock).toHaveAttribute('aria-pressed', 'false')

  const before: string = await page.frameLocator('iframe[title="Filament preview"]').locator('body').evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)
  await lock.click()
  await expect(lock).toHaveAttribute('aria-pressed', 'true')

  await field.fill('#112233')
  await expect(field).toHaveValue(/#/) // Locked edit must not change the effective preview value.
  await expect.poll(async (): Promise<string> => page.frameLocator('iframe[title="Filament preview"]').locator('body').evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor)).toBe(before)
})
