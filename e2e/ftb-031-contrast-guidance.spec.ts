import { expect, test, type APIResponse, type Download, type FrameLocator, type Locator, type Page } from '@playwright/test'
import { builderBaseUrl } from './urls'
import { resetBuilderStorageOnce } from './support/reset-builder-storage'
import { readDownload } from './support/ftb-052-padlocks'

test.skip(process.env.COMPOSE_E2E !== '1', 'FTB-031 contrast guidance requires the canonical Compose stack.')
test.use({ acceptDownloads: true })

const failingColor: string = '#fef3c7'
const failingRgb: string = 'rgb(254, 243, 199)'
const explicitDarkPage: string = '#111827'
const explicitDarkRgb: string = 'rgb(17, 24, 39)'

type SharedThemeSnapshot = {
  publicId: string
  theme: {
    foundations: {
      surfaces: { page: { light: string; dark: string } }
      text: { primary: { light: string; dark: string } }
      explicitPaths: string[]
    }
  }
}

function preview(page: Page): FrameLocator {
  return page.frameLocator('iframe[title="Filament preview"]')
}

async function openExportMenu(page: Page): Promise<void> {
  const summary: Locator = page.locator('summary[aria-label="Export actions"]')
  const open: boolean = await summary.evaluate((element: Element): boolean => element.parentElement?.hasAttribute('open') ?? false)
  if (!open) await summary.click()
}

async function openToolsMenu(page: Page): Promise<void> {
  const summary: Locator = page.locator('summary[data-tour="tools"]')
  const open: boolean = await summary.evaluate((element: Element): boolean => element.parentElement?.hasAttribute('open') ?? false)
  if (!open) await summary.click()
}

async function downloadText(page: Page, buttonName: string): Promise<{ download: Download; text: string }> {
  await openExportMenu(page)
  const pending: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button', { name: buttonName }).click()
  const download: Download = await pending
  return { download, text: await readDownload(download) }
}

async function persistedStateIncludes(page: Page, value: string): Promise<boolean> {
  return page.evaluate((expected: string): boolean => {
    const activeId: string = sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active') ?? ''
    return (localStorage.getItem(`ftb-theme:${activeId}`) ?? '').includes(expected)
  }, value)
}

test('shows failing contrast guidance through persistence, export, sharing, import, preview rendering, and mode history', async ({ page }: { page: Page }): Promise<void> => {
  test.setTimeout(180_000)
  await page.addInitScript(resetBuilderStorageOnce)
  await page.goto(builderBaseUrl)
  await expect(page.getByRole('heading', { name: 'Filament Theme Builder' })).toBeVisible()

  const guidance: Locator = page.locator('[data-contrast-guidance]')
  await expect(guidance).toBeVisible()
  await expect(guidance).toHaveAttribute('data-contrast-mode', 'light')
  await expect(guidance.locator('[data-contrast-pair]')).toHaveCount(18)
  await expect(guidance).toContainText('AA normal-text guidance uses a 4.5:1 reference ratio')
  await expect(guidance).toContainText('Disabled text rows are informational and exempt')
  await expect(guidance).toContainText('does not certify the whole theme as accessible')
  await expect(guidance).toContainText('semantic controls, raw overrides, custom CSS, and rendered states are excluded')

  const disabledRow: Locator = guidance.locator('[data-contrast-pair="text.disabled-on-surface.page"]')
  await expect(disabledRow).toHaveAttribute('data-contrast-status', 'exempt')
  await expect(disabledRow).toContainText('Exempt (disabled text)')
  await expect(disabledRow).not.toContainText('Below 4.5:1 guidance')

  const primaryRow: Locator = guidance.locator('[data-contrast-pair="text.primary-on-surface.page"]')
  await page.locator('#page-surface').fill(failingColor)
  await page.locator('#text-primary-light').fill(failingColor)
  await expect(primaryRow).toHaveAttribute('data-contrast-status', 'below-guidance')
  await expect(primaryRow).toContainText('Below 4.5:1 guidance')
  await expect(primaryRow).toContainText('1.00:1')
  await expect(preview(page).locator('body')).toHaveCSS('background-color', failingRgb)
  await expect(preview(page).locator('body')).toHaveCSS('color', failingRgb)

  const saveButton: Locator = page.getByRole('button', { name: 'Save theme' })
  await expect(saveButton).toBeEnabled()
  await saveButton.click()
  await expect.poll(async (): Promise<boolean> => persistedStateIncludes(page, failingColor)).toBe(true)

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Filament Theme Builder' })).toBeVisible()
  const reloadedGuidance: Locator = page.locator('[data-contrast-guidance]')
  const reloadedPrimaryRow: Locator = reloadedGuidance.locator('[data-contrast-pair="text.primary-on-surface.page"]')
  await expect(reloadedGuidance).toBeVisible()
  await expect(page.locator('#page-surface')).toHaveValue(failingColor)
  await expect(page.locator('#text-primary-light')).toHaveValue(failingColor)
  await expect(reloadedPrimaryRow).toHaveAttribute('data-contrast-status', 'below-guidance')
  await expect(reloadedPrimaryRow).toContainText('Below 4.5:1 guidance')
  await expect(preview(page).locator('body')).toHaveCSS('background-color', failingRgb)

  const jsonDownload: { download: Download; text: string } = await downloadText(page, 'Export theme JSON')
  expect(jsonDownload.download.suggestedFilename()).toBe('filament-theme.json')
  const exportedJson: { schemaVersion: number; foundations: { surfaces: { page: { light: string; dark: string } }; text: { primary: { light: string; dark: string } }; explicitPaths: string[] } } = JSON.parse(jsonDownload.text) as { schemaVersion: number; foundations: { surfaces: { page: { light: string; dark: string } }; text: { primary: { light: string; dark: string } }; explicitPaths: string[] } }
  expect(exportedJson.schemaVersion).toBe(10)
  expect(exportedJson.foundations.surfaces.page.light).toBe(failingColor)
  expect(exportedJson.foundations.text.primary.light).toBe(failingColor)
  expect(exportedJson.foundations.explicitPaths).toEqual(expect.arrayContaining(['surfaces.page.light', 'text.primary.light']))

  const cssDownload: { download: Download; text: string } = await downloadText(page, 'Download vanilla CSS')
  expect(cssDownload.download.suggestedFilename()).toBe('theme.css')
  expect(cssDownload.text).toContain(':where(html:not(.dark)) body')
  expect(cssDownload.text).toContain('background-color: #fef3c7;')
  expect(cssDownload.text).toContain('color: #fef3c7;')

  await page.getByRole('button', { name: 'Dark mode' }).click()
  await expect(reloadedGuidance).toHaveAttribute('data-contrast-mode', 'dark')
  await expect(reloadedPrimaryRow).toHaveAttribute('data-contrast-status', 'below-guidance')
  await expect(reloadedPrimaryRow).toContainText(failingColor)
  await expect(page.locator('#page-surface')).toHaveValue(failingColor)

  await page.locator('#page-surface').fill(explicitDarkPage)
  await expect(reloadedPrimaryRow).toHaveAttribute('data-contrast-status', 'meets-guidance')
  await expect(reloadedPrimaryRow).toContainText('Meets 4.5:1 guidance')
  await expect(preview(page).locator('body')).toHaveCSS('background-color', explicitDarkRgb)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(reloadedPrimaryRow).toHaveAttribute('data-contrast-status', 'below-guidance')
  await expect(page.locator('#page-surface')).toHaveValue(failingColor)
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(reloadedPrimaryRow).toHaveAttribute('data-contrast-status', 'meets-guidance')

  await page.getByRole('button', { name: 'Light mode' }).click()
  await expect(reloadedGuidance).toHaveAttribute('data-contrast-mode', 'light')
  await expect(reloadedPrimaryRow).toHaveAttribute('data-contrast-status', 'below-guidance')
  await expect(page.locator('#page-surface')).toHaveValue(failingColor)
  await expect(page.locator('#text-primary-light')).toHaveValue(failingColor)
  await saveButton.click()
  await expect.poll(async (): Promise<boolean> => persistedStateIncludes(page, explicitDarkPage)).toBe(true)

  await openToolsMenu(page)
  await page.getByRole('button', { name: 'Share theme' }).click()
  const shareDialog: Locator = page.getByRole('dialog', { name: 'Share theme' })
  await expect(shareDialog).toBeVisible()
  const shareInput: Locator = shareDialog.getByRole('textbox', { name: 'Share link' })
  await expect(shareInput).toHaveValue(/\/theme\/[a-f0-9]{32}$/)
  const shareUrl: string = await shareInput.inputValue()
  expect(shareUrl.startsWith(builderBaseUrl)).toBe(true)
  const shareId: string = new URL(shareUrl).pathname.split('/').pop() ?? ''
  expect(shareId).toMatch(/^[a-f0-9]{32}$/)
  const snapshotResponse: APIResponse = await page.request.get(new URL(`/api/shares/${shareId}`, builderBaseUrl).toString())
  expect(snapshotResponse.status()).toBe(200)
  const snapshot: SharedThemeSnapshot = await snapshotResponse.json() as SharedThemeSnapshot
  expect(snapshot.publicId).toBe(shareId)
  expect(snapshot.theme.foundations.surfaces.page).toEqual({ light: failingColor, dark: explicitDarkPage })
  expect(snapshot.theme.foundations.text.primary.light).toBe(failingColor)
  expect(snapshot.theme.foundations.explicitPaths).toEqual(expect.arrayContaining(['surfaces.page.light', 'text.primary.light', 'surfaces.page.dark']))
  await shareDialog.getByRole('button', { name: 'Close share theme' }).click()
  await expect(shareDialog).toBeHidden()

  await page.goto(shareUrl)
  const importDialog: Locator = page.getByRole('dialog', { name: 'Import preview' })
  await expect(importDialog).toBeVisible()
  const themeNameInput: Locator = importDialog.getByRole('textbox', { name: 'Theme name' })
  await expect(themeNameInput).toHaveValue(/Shared theme [a-f0-9]{8}/)
  await themeNameInput.fill('Shared contrast warning')
  await importDialog.getByRole('button', { name: 'Confirm import' }).click()
  await expect(importDialog).toBeHidden()
  await expect(page.locator('[data-active-theme-name]')).toHaveText('Shared contrast warning')

  const importedGuidance: Locator = page.locator('[data-contrast-guidance]')
  const importedPrimaryRow: Locator = importedGuidance.locator('[data-contrast-pair="text.primary-on-surface.page"]')
  await expect(importedGuidance).toHaveAttribute('data-contrast-mode', 'light')
  await expect(importedPrimaryRow).toHaveAttribute('data-contrast-status', 'below-guidance')
  await expect(page.locator('#page-surface')).toHaveValue(failingColor)
  await expect(page.locator('#text-primary-light')).toHaveValue(failingColor)
  await expect(preview(page).locator('body')).toHaveCSS('background-color', failingRgb)

  await page.getByRole('button', { name: 'Dark mode' }).click()
  await expect(importedGuidance).toHaveAttribute('data-contrast-mode', 'dark')
  await expect(page.locator('#page-surface')).toHaveValue(explicitDarkPage)
  await expect(importedPrimaryRow).toHaveAttribute('data-contrast-status', 'meets-guidance')
  await expect(preview(page).locator('body')).toHaveCSS('background-color', explicitDarkRgb)
})
