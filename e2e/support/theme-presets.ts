import { expect, type Locator, type Page } from '@playwright/test'

function previewRoot(page: Page): Locator {
  return page.frameLocator('iframe[title="Filament preview"]').locator('html')
}

export async function expectPageBackground(page: Page, color: string): Promise<void> {
  const body: Locator = page.frameLocator('iframe[title="Filament preview"]').locator('body')
  await expect
    .poll((): Promise<string> =>
      body.evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor),
    )
    .toBe(color)
}

export async function expectPreviewMode(page: Page, dark: boolean): Promise<void> {
  await expect
    .poll((): Promise<boolean> =>
      previewRoot(page).evaluate((element: HTMLElement): boolean =>
        element.classList.contains('dark'),
      ),
    )
    .toBe(dark)
}

export async function expectPreviewPrimary(page: Page, expected: string): Promise<void> {
  await expect
    .poll((): Promise<string> =>
      previewRoot(page).evaluate((element: HTMLElement): string =>
        getComputedStyle(element).getPropertyValue('--ftb-palette-primary-500').trim(),
      ),
    )
    .toBe(expected)
}

function toolsMenu(page: Page): Locator {
  return page
    .locator('[data-toolbar-menu]')
    .filter({ has: page.getByLabel('Theme tools', { exact: true }) })
}

export async function openThemePresets(page: Page): Promise<Locator> {
  const menu: Locator = toolsMenu(page)
  const trigger: Locator = menu.getByRole('button', { name: 'Theme presets' })
  if (!(await trigger.isVisible())) await menu.locator('summary').click()
  await trigger.click()
  const dialog: Locator = page.getByRole('dialog', { name: 'Theme presets' })
  await expect(dialog).toBeVisible()
  return dialog
}

export async function openThemeManager(page: Page): Promise<Locator> {
  const menu: Locator = toolsMenu(page)
  const trigger: Locator = menu.getByRole('button', { name: 'Manage themes' })
  if (!(await trigger.isVisible())) await menu.locator('summary').click()
  await trigger.click()
  const dialog: Locator = page.getByRole('dialog', { name: 'Manage themes' })
  await expect(dialog).toBeVisible()
  return dialog
}
