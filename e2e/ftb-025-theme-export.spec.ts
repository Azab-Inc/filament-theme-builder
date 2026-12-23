import { expect, test, type Browser, type BrowserContext, type Download, type Frame, type Page, type StorageState } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { refreshFtb056Auth, resetFtb056Preview, switchFtb056Mode } from './support/ftb-056-text-fixture'
import { openNativeCharts } from './support/native-chart-fixture'
import { readNativeChart, readNativeChartOption } from './support/chart-runtime'
import { compileExportTailwind, openExportConsumer } from './support/theme-export-consumer'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway')
test.setTimeout(300_000)

test('both syntaxes and strategies reproduce chart edits and native styles in clean Filament consumers', async ({ page, browser }: { page: Page; browser: Browser }): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  await page.getByRole('tab', { name: 'Components', exact: true }).click()
  const preview: Frame = await openNativeCharts(page)
  await expect(preview.locator('[data-export-primary-reference]')).toBeVisible()
  await page.getByRole('textbox', { name: 'Primary color text', exact: true }).fill('#0f766e')
  await expect.poll((): Promise<string> => preview.locator('[data-export-primary-reference]').evaluate((element: HTMLElement): string => getComputedStyle(element).getPropertyValue('--primary-500').trim())).toBe('#0f766e')
  const primary: Map<string, string> = new Map<string, string>()
  primary.set('light', await preview.locator('[data-export-primary-reference]').evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor))
  await page.getByLabel('Chart line tension', { exact: true }).fill('0.25')
  await page.getByLabel('Chart grid color', { exact: true }).fill('#123456')
  await page.getByRole('combobox', { name: 'Chart point style', exact: true }).selectOption('triangle')
  await switchFtb056Mode(page, 'Dark')
  await page.getByLabel('Chart line tension', { exact: true }).fill('0.75')
  await page.getByLabel('Chart grid color', { exact: true }).fill('#abcdef')
  await expect(preview.locator('html')).toHaveClass(/dark/)
  primary.set('dark', await preview.locator('[data-export-primary-reference]').evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor))
  await switchFtb056Mode(page, 'Light')
  const auth: StorageState = await page.context().storageState()
  const saved: () => Promise<string | null> = (): Promise<string | null> => page.evaluate((): string | null => localStorage.getItem(`ftb-theme:${sessionStorage.getItem('ftb-theme-active')}`))
  const before: string | null = await saved()
  const native: Map<string, { background: string; chart: Record<string, unknown> }> = new Map()
  const line: string = '.fi-wi-chart [data-chart-type="line"] canvas'
  for (const mode of ['light', 'dark'] as const) {
    const baseline: { context: BrowserContext; page: Page } = await openExportConsumer(browser, auth, '', mode)
    try { native.set(mode, { background: await baseline.page.locator('body').evaluate((element: HTMLElement): string => getComputedStyle(element).backgroundColor), chart: await readNativeChart(baseline.page.mainFrame(), line) }) }
    finally { await baseline.context.close() }
  }
  await page.getByLabel('Export actions', { exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Export syntax', exact: true })).toHaveValue('vanilla')
  await expect(page.getByRole('combobox', { name: 'Export strategy', exact: true })).toHaveValue('minimal')
  await page.screenshot({ path: test.info().outputPath('exports-desktop.png') })
  for (const syntax of ['vanilla', 'tailwind'] as const) for (const strategy of ['minimal', 'fully-explicit'] as const) {
    if (!await page.getByRole('combobox', { name: 'Export syntax', exact: true }).isVisible()) await page.getByLabel('Export actions', { exact: true }).click()
    await page.getByRole('combobox', { name: 'Export syntax', exact: true }).selectOption(syntax)
    await page.getByRole('combobox', { name: 'Export strategy', exact: true }).selectOption(strategy)
    const pending: Promise<Download> = page.waitForEvent('download')
    await page.getByRole('button', { name: syntax === 'vanilla' ? 'Download vanilla CSS' : 'Download Tailwind CSS', exact: true }).click()
    const download: Download = await pending
    expect(download.suggestedFilename()).toBe(syntax === 'vanilla' ? 'theme.css' : 'theme.tailwind.css')
    const source: string = await readFile((await download.path())!, 'utf8')
    expect(source).toContain('Generated with Filament Theme Builder')
    if (syntax === 'tailwind') expect(source).toContain('@apply ftb-')
    const css: string = syntax === 'tailwind' ? compileExportTailwind(source) : source
    for (const mode of ['light', 'dark'] as const) {
      const consumer: { context: BrowserContext; page: Page } = await openExportConsumer(browser, auth, css, mode)
      try {
        await expect.poll((): Promise<unknown> => readNativeChartOption(consumer.page.mainFrame(), line, ['tension'])).toBe(mode === 'light' ? 0.25 : 0.75)
        await expect.poll((): Promise<unknown> => readNativeChartOption(consumer.page.mainFrame(), line, ['pointStyle'])).toBe('triangle')
        await expect(consumer.page.locator('.fi-wi-chart-grid-color').first()).toHaveCSS('color', mode === 'light' ? 'rgb(18, 52, 86)' : 'rgb(171, 205, 239)')
        await expect(consumer.page.locator('body')).toHaveCSS('background-color', native.get(mode)!.background)
        await expect(consumer.page.locator('[data-export-primary-reference]')).toHaveCSS('background-color', primary.get(mode)!)
        const chart: Record<string, unknown> = await readNativeChart(consumer.page.mainFrame(), line)
        expect((chart.data as unknown[])[1]).toEqual((native.get(mode)!.chart.data as unknown[])[1])
      } finally { await consumer.context.close() }
    }
    expect(await saved()).toBe(before)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  if (!await page.getByRole('combobox', { name: 'Export syntax', exact: true }).isVisible()) await page.getByLabel('Export actions', { exact: true }).click()
  await page.getByRole('combobox', { name: 'Export syntax', exact: true }).focus()
  await expect(page.getByRole('combobox', { name: 'Export syntax', exact: true })).toBeFocused()
  const box: Awaited<ReturnType<ReturnType<Page['getByRole']>['boundingBox']>> = await page.getByRole('combobox', { name: 'Export syntax', exact: true }).boundingBox()
  expect(box && box.x >= 0 && box.x + box.width <= 390).toBe(true)
  await page.screenshot({ path: test.info().outputPath('exports-mobile.png') })
})
