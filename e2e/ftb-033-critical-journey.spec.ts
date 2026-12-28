import { expect, test, type Download, type Frame, type Locator, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { refreshFtb056Auth, resetFtb056Preview, switchFtb056Mode } from './support/ftb-056-text-fixture'
import { openHandoff } from './support/toolbar'
import { journeyBudget } from './support/verification-timeouts'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway.')
test.setTimeout(journeyBudget.multiSurface)

test('edits a draft, previews it in the real iframe, and exports the same values', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)

  await page.getByRole('tab', { name: 'Branding', exact: true }).click()
  await page.getByRole('textbox', { name: 'App name' }).fill('FTB-033 Journey Draft')
  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await page.getByRole('textbox', { name: 'Primary color text', exact: true }).fill('#0f766e')

  const preview: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
  expect(preview).toBeDefined()
  await expect.poll(async (): Promise<string> => preview
    ? await preview.locator('html').evaluate((root: HTMLElement): string => getComputedStyle(root).getPropertyValue('--ftb-primary').trim())
    : '').toBe('#0f766e')
  await expect.poll(async (): Promise<string> => preview ? await preview.title() : '').toContain('FTB-033 Journey Draft')

  const dialog: Locator = await openHandoff(page)
  const snippet: string = (await dialog.locator('[data-export-handoff-output="provider"]').textContent()) ?? ''
  expect(snippet).toContain("->brandName('FTB-033 Journey Draft')")
  const guidance: string = (await dialog.locator('[data-export-handoff-output="guidance"]').textContent()) ?? ''
  expect(guidance).toContain('Vanilla CSS')
  await dialog.getByRole('button', { name: 'Close export handoff', exact: true }).click()
  await expect(dialog).toBeHidden()

  const downloadPromise: Promise<Download> = page.waitForEvent('download')
  await page.getByLabel('Export actions', { exact: true }).click()
  await page.getByRole('button', { name: 'Download vanilla CSS', exact: true }).click()
  const download: Download = await downloadPromise
  expect(download.suggestedFilename()).toBe('theme.css')
  const css: string = await readFile((await download.path())!, 'utf8')
  expect(css).toContain('--ftb-palette-primary')
  expect(css).toContain('#0f766e')

  const saved: string | null = await page.evaluate((): string | null => {
    const id: string | null = sessionStorage.getItem('ftb-theme-active') ?? localStorage.getItem('ftb-theme-active')
    return id ? localStorage.getItem(`ftb-theme:${id}`) : null
  })
  expect(saved).toContain('FTB-033 Journey Draft')
  expect(saved).toContain('#0f766e')
})

test('tests dark mode and a representative responsive width during the edit-to-preview journey', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  await page.getByRole('tab', { name: 'Foundations', exact: true }).click()
  await page.getByRole('textbox', { name: 'Primary color text', exact: true }).fill('#22d3ee')
  await switchFtb056Mode(page, 'Dark')

  const preview: Frame | undefined = page.frames().find((frame: Frame): boolean => frame.url().includes('/demo/admin'))
  expect(preview).toBeDefined()
  await expect(preview!.locator('html')).toHaveClass(/dark/)
  await expect.poll((): Promise<string> => preview!.locator('html').evaluate(
    (root: HTMLElement): string => getComputedStyle(root).getPropertyValue('--ftb-primary').trim(),
  )).toBe('#22d3ee')

  await page.locator('[data-preview-preset="mobile"]').click()
  await expect(page.locator('[data-preview-preset="mobile"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-preview-width]')).toHaveText('390 px')
  const frame: { width: number; height: number } | null = await page.locator('[data-editor-iframe]').boundingBox()
  expect(frame).not.toBeNull()
  expect(Math.round(frame!.width)).toBe(390)

  await switchFtb056Mode(page, 'Light')
  await expect(preview!.locator('html')).not.toHaveClass(/dark/)
})
