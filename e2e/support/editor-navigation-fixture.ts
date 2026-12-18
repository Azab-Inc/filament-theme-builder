import { expect, type Locator, type Page } from '@playwright/test'

export const expectedEditorNavigation: { readonly sidebar: readonly string[]; readonly topNavigation: readonly string[] } = {
  sidebar: ['Foundations', 'Components', 'Branding', 'Icons', 'Advanced', 'Coverage'],
  topNavigation: ['Foundations', 'Components', 'Branding', 'Icons', 'Advanced', 'Coverage'],
} as const

export type EditorNavigationMode = keyof typeof expectedEditorNavigation

export async function assertEditorNavigationFixture(page: Page, mode: EditorNavigationMode): Promise<void> {
  const expectedLabels: readonly string[] = expectedEditorNavigation[mode]
  const tabs: Locator = page.getByRole('tab')
  await expect(tabs).toHaveCount(expectedLabels.length)
  await expect(tabs).toHaveText([...expectedLabels])
  await expect(page.locator('[role="tablist"]')).toHaveAttribute('aria-label', 'Editor sections')

  for (const label of expectedLabels) {
    const tab: Locator = page.getByRole('tab', { name: label, exact: true })
    const panelId: string | null = await tab.getAttribute('aria-controls')
    expect(panelId, label).toBeTruthy()
    await expect(page.locator(`#${panelId}`)).toHaveAttribute('aria-labelledby', await tab.getAttribute('id') ?? '')
    await expect(tab).toHaveAttribute('aria-selected', /true|false/)
  }

  const first: Locator = page.getByRole('tab', { name: expectedLabels[0], exact: true })
  const last: Locator = page.getByRole('tab', { name: expectedLabels.at(-1), exact: true })
  await first.focus()
  await page.keyboard.press('Home')
  await expect(first).toBeFocused()
  await page.keyboard.press('End')
  await expect(last).toBeFocused()
}
