import { expect, type Locator, type Page } from '@playwright/test'

export async function openToolbarMenu(page: Page, name: 'Theme tools' | 'Export actions'): Promise<void> {
  const trigger: Locator = page.locator(`summary[aria-label="${name}"]`)
  if (!await trigger.evaluate((element: Element): boolean => element.parentElement?.hasAttribute('open') === true)) await trigger.click()
}

export async function openHandoff(page: Page): Promise<Locator> {
  await openToolbarMenu(page, 'Export actions')
  await page.getByRole('button', { name: 'Open export handoff', exact: true }).click()
  const dialog: Locator = page.getByRole('dialog', { name: 'Export handoff' })
  await expect(dialog).toBeVisible()
  return dialog
}
