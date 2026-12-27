import { expect, test, type Locator, type Page } from '@playwright/test'
import { resetBuilderStorageOnce } from './support/reset-builder-storage'
import { journeyBudget } from './support/verification-timeouts'
test.setTimeout(journeyBudget.ordinary)
import {
  expectPageBackground,
  expectPreviewMode,
  expectPreviewPrimary,
  openThemeManager,
  openThemePresets,
} from './support/theme-presets'

const baseUrl: string = process.env.COMPOSE_BASE_URL ?? 'http://127.0.0.1:4175'
test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the canonical Compose stack')

const presetNames: string[] = [
  'Default',
  'Minimal',
  'Soft',
  'Sharp',
  'Corporate',
  'Midnight',
  'Colorful',
  'Compact',
]
const presetDescriptions: string[] = [
  'Stock Filament theme.',
  'Flat neutral surfaces with crisp edges.',
  'Warm rose accents with rounded, gentle surfaces.',
  'High-contrast teal with square borders.',
  'Trustworthy blue with a compact radius.',
  'Deep indigo dark surfaces with a bright accent.',
  'Vivid fuchsia primary across generated palettes.',
  'Tighter spacing and controls for dense panels.',
]
const stockPage: string = 'oklch(0.985 0 0)'
const presetPrimary: Record<string, { light: string; dark: string }> = {
  Default: { light: '#6366f1', dark: '#6366f1' },
  Minimal: { light: '#52525b', dark: '#52525b' },
  Soft: { light: '#f43f5e', dark: '#fb7185' },
  Sharp: { light: '#0f766e', dark: '#2dd4bf' },
  Corporate: { light: '#1d4ed8', dark: '#60a5fa' },
  Midnight: { light: '#6366f1', dark: '#a5b4fc' },
  Colorful: { light: '#d946ef', dark: '#e879f9' },
  Compact: { light: '#0d9488', dark: '#2dd4bf' },
}
const primaryField: (page: Page) => Locator = (page: Page): Locator =>
  page.locator('#toolbar-primary-color')

test.describe('FTB-020 starter theme presets', (): void => {
  test.beforeEach(async ({ page }: { page: Page }): Promise<void> => {
    await page.addInitScript(resetBuilderStorageOnce)
    await page.goto(baseUrl)
  })

  test('lists every preset and applies a pristine preset to both preview modes', async ({
    page,
  }: {
    page: Page
  }): Promise<void> => {
    const dialog: Locator = await openThemePresets(page)
    const list: Locator = dialog.getByRole('list', { name: 'Theme presets' })
    await expect(list.getByRole('listitem')).toHaveCount(8)
    for (const [index, name] of presetNames.entries()) {
      const option: Locator = list.getByRole('button', {
        name: `Apply ${name} preset`,
      })
      await expect(option).toContainText(name)
      await expect(option).toContainText(presetDescriptions[index])
    }
    await expect(list.getByRole('button', { name: 'Apply Default preset' })).toBeFocused()
    for (let index: number = 0; index < 4; index += 1) {
      await page.keyboard.press('Tab')
      await expect
        .poll((): Promise<boolean> =>
          page.evaluate((): boolean => document.activeElement?.closest('dialog') !== null),
        )
        .toBe(true)
    }

    await list.getByRole('button', { name: 'Apply Minimal preset' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await expectPageBackground(page, 'rgb(255, 255, 255)')
    await expect(primaryField(page)).toHaveValue('#52525b')

    await page.getByRole('button', { name: 'Dark mode' }).click()
    await expect(page.frameLocator('iframe[title="Filament preview"]').locator('html')).toHaveClass(
      /dark/,
    )
    await expectPageBackground(page, 'rgb(9, 9, 11)')
  })

  test('renders every preset with canonical light and dark preview primaries', async ({
    page,
  }: {
    page: Page
  }): Promise<void> => {
    test.setTimeout(journeyBudget.multiSurface)
    let modified: boolean = false
    for (const name of presetNames) {
      const dialog: Locator = await openThemePresets(page)
      await dialog.getByRole('button', { name: `Apply ${name} preset` }).click()
      if (modified) {
        const warning: Locator = page.getByRole('alertdialog', {
          name: 'Replace modified theme?',
        })
        await expect(warning).toBeVisible()
        await expect(warning).toContainText(name)
        await warning.getByRole('button', { name: `Confirm apply ${name} preset` }).click()
      }
      await expect(dialog).toBeHidden()
      modified = name !== 'Default'

      const primary: { light: string; dark: string } = presetPrimary[name]!
      await expectPreviewMode(page, false)
      await expectPreviewPrimary(page, primary.light)
      await page.getByRole('button', { name: 'Dark mode' }).click()
      await expectPreviewMode(page, true)
      await expectPreviewPrimary(page, primary.dark)
      await page.getByRole('button', { name: 'Light mode' }).click()
      await expectPreviewMode(page, false)
      await expectPreviewPrimary(page, primary.light)
    }
  })

  test('warns before replacing modified work, cancels with Escape, and confirms explicitly', async ({
    page,
  }: {
    page: Page
  }): Promise<void> => {
    await primaryField(page).fill('#0f766e')
    const dialog: Locator = await openThemePresets(page)
    const option: Locator = dialog.getByRole('button', {
      name: 'Apply Corporate preset',
    })
    const trigger: Locator = page.getByRole('button', {
      name: 'Theme presets',
    })

    await option.click()
    const warning: Locator = page.getByRole('alertdialog', {
      name: 'Replace modified theme?',
    })
    await expect(warning).toBeVisible()
    await expect(warning).toContainText('Corporate')
    await expect(warning.getByRole('button', { name: 'Cancel preset change' })).toBeFocused()
    await warning.getByRole('button', { name: 'Cancel preset change' }).click()
    await expect(warning).toBeHidden()
    await expect(dialog).toBeVisible()
    await expect(option).toBeFocused()
    await expect(primaryField(page)).toHaveValue('#0f766e')

    await option.click()
    await expect(warning).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(warning).toBeHidden()
    await expect(dialog).toBeVisible()
    await expect(option).toBeFocused()

    await option.click()
    await warning.getByRole('button', { name: 'Confirm apply Corporate preset' }).click()
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()
    await expect(primaryField(page)).toHaveValue('#1d4ed8')
  })

  test('persists a pristine preset and keeps undo and redo after reload', async ({
    page,
  }: {
    page: Page
  }): Promise<void> => {
    const dialog: Locator = await openThemePresets(page)
    await dialog.getByRole('button', { name: 'Apply Soft preset' }).click()
    await expect(dialog).toBeHidden()
    await expect(primaryField(page)).toHaveValue('#f43f5e')
    await expectPageBackground(page, 'rgb(255, 247, 247)')
    await expect
      .poll((): Promise<string | null> =>
        page.evaluate((): string | null => {
          const id: string | null = sessionStorage.getItem('ftb-theme-active')
          const raw: string | null = id ? localStorage.getItem(`ftb-theme:${id}`) : null
          return raw
            ? (
                JSON.parse(raw) as {
                  foundations: { surfaces: { page: { light: string } } }
                }
              ).foundations.surfaces.page.light
            : null
        }),
      )
      .toBe('#fff7f7')
    await page.reload()

    await expect(primaryField(page)).toHaveValue('#f43f5e')
    await expectPageBackground(page, 'rgb(255, 247, 247)')
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(primaryField(page)).toHaveValue('#6366f1')
    await expectPageBackground(page, stockPage)
    await page.getByRole('button', { name: 'Redo' }).click()
    await expect(primaryField(page)).toHaveValue('#f43f5e')
    await expectPageBackground(page, 'rgb(255, 247, 247)')
  })

  test('applies presets only to the active local theme', async ({
    page,
  }: {
    page: Page
  }): Promise<void> => {
    const manager: Locator = await openThemeManager(page)
    const rename: Locator = page.getByRole('textbox', {
      name: 'Rename theme name',
    })
    await manager.getByRole('button', { name: 'Rename Untitled' }).click()
    await rename.fill('Theme A')
    await manager.getByRole('button', { name: 'Save theme name' }).click()
    await manager.getByRole('button', { name: 'Create theme' }).click()
    await manager.getByRole('button', { name: 'Rename Untitled' }).click()
    await rename.fill('Theme B')
    await manager.getByRole('button', { name: 'Save theme name' }).click()
    await page.keyboard.press('Escape')
    await expect(manager).toBeHidden()

    const dialog: Locator = await openThemePresets(page)
    await dialog.getByRole('button', { name: 'Apply Midnight preset' }).click()
    await expect(dialog).toBeHidden()
    await expectPageBackground(page, 'rgb(238, 242, 255)')

    const firstManager: Locator = await openThemeManager(page)
    await firstManager.getByRole('button', { name: 'Open Theme A' }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByLabel('Active theme', { exact: true })).toHaveText('Theme A')
    await expectPageBackground(page, stockPage)
    await expect(primaryField(page)).toHaveValue('#6366f1')

    const secondManager: Locator = await openThemeManager(page)
    await secondManager.getByRole('button', { name: 'Open Theme B' }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByLabel('Active theme', { exact: true })).toHaveText('Theme B')
    await expectPageBackground(page, 'rgb(238, 242, 255)')
  })
})
