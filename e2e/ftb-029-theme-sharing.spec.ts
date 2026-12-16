import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test'
import { resetBuilderStorageOnce } from './support/reset-builder-storage'
import { builderBaseUrl } from './urls'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the canonical Compose stack')

const customCss: string = ':root { --ftb-share-marker: rgb(12, 34, 56); }'

function preview(page: Page): FrameLocator {
  return page.frameLocator('iframe[title="Filament preview"]')
}

async function computedShareMarker(page: Page): Promise<string> {
  return preview(page)
    .locator('body')
    .evaluate((): string => getComputedStyle(document.documentElement).getPropertyValue('--ftb-share-marker').trim())
}

async function managedStyleText(page: Page): Promise<string> {
  return preview(page)
    .locator('body')
    .evaluate((): string => document.getElementById('ftb-managed-theme')?.textContent ?? '')
}

async function openTools(page: Page): Promise<void> {
  const summary: Locator = page.locator('summary[data-tour="tools"]')
  if (!(await summary.evaluate((element: Element): boolean => element.parentElement?.hasAttribute('open') ?? false))) await summary.click()
}

async function storedThemeSnapshot(page: Page): Promise<{ active: string | null; index: string | null; state: string | null; keys: string[] }> {
  return page.evaluate((): { active: string | null; index: string | null; state: string | null; keys: string[] } => {
    const active: string | null = localStorage.getItem('ftb-theme-active')
    return {
      active,
      index: localStorage.getItem('ftb-themes'),
      state: localStorage.getItem(`ftb-theme:${active ?? ''}`),
      keys: Object.keys(localStorage).sort(),
    }
  })
}

test.describe('FTB-029 temporary theme sharing', (): void => {
  test.beforeEach(async ({ page }: { page: Page }): Promise<void> => {
    await page.addInitScript(resetBuilderStorageOnce)
  })

  test('shares a canonical theme with custom CSS, requires explicit confirmation, preserves local themes, and falls back safely', async ({
    page,
  }: {
    page: Page
  }): Promise<void> => {
    test.setTimeout(120_000)
    await page.goto(builderBaseUrl)
    await expect(page.locator('[data-active-theme-name]')).toHaveText('Untitled')
    const oldThemeId: string | null = await page.evaluate((): string | null => localStorage.getItem('ftb-theme-active'))
    expect(oldThemeId).toBeTruthy()

    await page.getByRole('tab', { name: 'Advanced' }).click()
    await page.locator('#advanced-custom-css').fill(customCss)
    await expect.poll(async (): Promise<string> => computedShareMarker(page)).toBe('rgb(12, 34, 56)')
    await expect.poll(async (): Promise<boolean> => page.evaluate((css: string): boolean => Object.values(localStorage).some((value: string): boolean => value.includes(css.slice(0, 24))), customCss)).toBe(true)

    await openTools(page)
    await page.getByRole('button', { name: 'Share theme' }).click()
    const shareDialog: Locator = page.getByRole('dialog', { name: 'Share theme' })
    await expect(shareDialog).toBeVisible()
    const shareLinkInput: Locator = shareDialog.getByRole('textbox', { name: 'Share link' })
    await expect(shareLinkInput).toHaveValue(new RegExp(`^${builderBaseUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/theme/[a-f0-9]{32}$`))
    const shareUrl: string = await shareLinkInput.inputValue()
    await expect(shareDialog).toContainText('expires in 5 days')
    await expect(shareDialog.getByRole('button', { name: 'Copy share link' })).toBeVisible()
    await shareDialog.getByRole('button', { name: 'Close share theme' }).click()
    await expect(shareDialog).toBeHidden()

    await page.goto(shareUrl)
    const importDialog: Locator = page.getByRole('dialog', { name: 'Import preview' })
    await expect(importDialog).toBeVisible()
    expect(await page.evaluate((): string | null => localStorage.getItem('ftb-theme-active'))).toBe(oldThemeId)
    await expect(page.locator('[data-active-theme-name]')).toHaveText('Untitled')
    expect(await page.evaluate((id: string | null): string | null => localStorage.getItem(`ftb-theme:${id ?? ''}`), oldThemeId)).toContain('--ftb-share-marker')

    await importDialog.getByRole('textbox', { name: 'Theme name' }).fill('Shared import')
    await importDialog.getByRole('button', { name: 'Confirm import' }).click()
    await expect(importDialog).toBeHidden()
    await expect(page.locator('[data-active-theme-name]')).toHaveText('Shared import')
    await expect.poll(async (): Promise<string> => computedShareMarker(page)).toBe('rgb(12, 34, 56)')
    expect(await managedStyleText(page)).toContain(customCss)
    await page.getByRole('tab', { name: 'Advanced' }).click()
    await expect(page.locator('#advanced-custom-css')).toHaveValue(customCss)

    const storedThemes: Array<{ id: string; name: string }> = await page.evaluate((): Array<{ id: string; name: string }> => JSON.parse(localStorage.getItem('ftb-themes') ?? '[]') as Array<{ id: string; name: string }>)
    expect(storedThemes).toEqual(expect.arrayContaining([expect.objectContaining({ id: oldThemeId, name: 'Untitled' }), expect.objectContaining({ name: 'Shared import' })]))
    expect(await page.evaluate((id: string | null): string | null => localStorage.getItem(`ftb-theme:${id ?? ''}`), oldThemeId)).toContain('--ftb-share-marker')

    await page.goto(`${builderBaseUrl}/theme/${'0'.repeat(32)}`)
    const unavailableDialog: Locator = page.getByRole('dialog', { name: 'Import preview' })
    await expect(unavailableDialog).toBeVisible()
    await expect(unavailableDialog.getByRole('alert')).toContainText('not available')
    const newThemeLink: Locator = unavailableDialog.getByRole('link', { name: 'Start a new theme' })
    await expect(newThemeLink).toHaveAttribute('href', '/')
    await newThemeLink.click()
    await expect(page).toHaveURL(`${builderBaseUrl}/`)
    await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeHidden()
  })
  test('cancels a valid shared theme preview without replacing local themes', async ({ page }: { page: Page }): Promise<void> => {
    test.setTimeout(120_000)
    const cancelCss: string = ':root { --ftb-share-cancel-marker: rgb(34, 56, 78); }'
    await page.goto(builderBaseUrl)
    await page.getByRole('tab', { name: 'Advanced' }).click()
    await page.locator('#advanced-custom-css').fill(cancelCss)
    await expect.poll(async (): Promise<boolean> => page.evaluate((css: string): boolean => Object.values(localStorage).some((value: string): boolean => value.includes(css.slice(0, 24))), cancelCss)).toBe(true)

    await openTools(page)
    await page.getByRole('button', { name: 'Share theme' }).click()
    const shareDialog: Locator = page.getByRole('dialog', { name: 'Share theme' })
    await expect(shareDialog).toBeVisible()
    const shareLinkInput: Locator = shareDialog.getByRole('textbox', { name: 'Share link' })
    await expect(shareLinkInput).toHaveValue(/\/theme\/[a-f0-9]{32}$/)
    const shareUrl: string = await shareLinkInput.inputValue()
    await shareDialog.getByRole('button', { name: 'Close share theme' }).click()
    await expect(shareDialog).toBeHidden()

    const before: { active: string | null; index: string | null; state: string | null; keys: string[] } = await storedThemeSnapshot(page)
    expect(before.active).toBeTruthy()
    expect(before.index).toBeTruthy()
    expect(before.state).toContain('--ftb-share-cancel-marker')

    await page.goto(shareUrl)
    const importDialog: Locator = page.getByRole('dialog', { name: 'Import preview' })
    await expect(importDialog).toBeVisible()
    await expect(importDialog.getByRole('textbox', { name: 'Theme name' })).toBeVisible()
    await importDialog.getByRole('button', { name: 'Cancel import' }).click()
    await expect(importDialog).toBeHidden()

    expect(await storedThemeSnapshot(page)).toEqual(before)
  })

})
