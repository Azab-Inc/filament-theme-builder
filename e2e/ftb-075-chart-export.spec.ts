import { expect, test, type Download, type Frame, type Locator, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { refreshFtb056Auth, resetFtb056Preview, switchFtb056Mode } from './support/ftb-056-text-fixture'
import { openNativeCharts } from './support/native-chart-fixture'
import { journeyBudget } from './support/verification-timeouts'
import { readNativeChart } from './support/chart-runtime'
import { composeBaseUrl } from './urls'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway.')
test.setTimeout(journeyBudget.nativeChart)

const lineSelector: string = '.fi-wi-chart [data-chart-type="line"] canvas'

function chartPanel(page: Page, key: string): Locator {
  return page.locator(`[data-chart-inventory-key="${key}"]`)
}

function seriesInput(panel: Locator, index: number, field: string): Locator {
  return panel.getByLabel(`Series ${index} ${field}`, { exact: true })
}

function datasetColor(rendered: Record<string, unknown>, index: number, property: string): string {
  const datasets: Array<Record<string, unknown>> = rendered.data as Array<Record<string, unknown>>
  return String(datasets[index]?.[property])
}

test('downloads and copies chart config, trait, mode-sync and guidance with preview parity and CSS separation', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(composeBaseUrl).origin })
  await page.getByRole('tab', { name: 'Components', exact: true }).click()
  const frame: Frame = await openNativeCharts(page)
  const panel: Locator = chartPanel(page, 'appearance-line')
  await expect(panel).toBeVisible({ timeout: 30_000 })

  const typeSelect: Locator = panel.getByRole('combobox', { name: 'Chart type for appearance-line', exact: true })
  await typeSelect.selectOption('bar')
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, lineSelector)).type).toBe('bar')

  await seriesInput(panel, 0, 'background').fill('#112233')
  await seriesInput(panel, 0, 'border').fill('#223344')
  await seriesInput(panel, 1, 'background').fill('#123abc')
  await seriesInput(panel, 1, 'border').fill('#43cdef')
  await page.getByLabel('Chart line tension', { exact: true }).fill('0.25')
  await page.getByLabel('Chart grid color', { exact: true }).fill('#123456')
  await expect.poll(async (): Promise<string> => datasetColor(await readNativeChart(frame, lineSelector), 0, 'backgroundColor')).toBe('#112233')
  const lightChart: Record<string, unknown> = await readNativeChart(frame, lineSelector)

  await switchFtb056Mode(page, 'Dark')
  await seriesInput(panel, 0, 'background').fill('#445566')
  await seriesInput(panel, 0, 'border').fill('#556677')
  await seriesInput(panel, 1, 'background').fill('#99aabb')
  await seriesInput(panel, 1, 'border').fill('#aabbcc')
  await page.getByLabel('Chart line tension', { exact: true }).fill('0.75')
  await expect.poll(async (): Promise<string> => datasetColor(await readNativeChart(frame, lineSelector), 0, 'backgroundColor')).toBe('#445566')
  const darkChart: Record<string, unknown> = await readNativeChart(frame, lineSelector)
  await switchFtb056Mode(page, 'Light')
  await expect.poll(async (): Promise<string> => datasetColor(await readNativeChart(frame, lineSelector), 0, 'backgroundColor')).toBe('#112233')

  const saved: () => Promise<string | null> = (): Promise<string | null> => page.evaluate((): string | null => localStorage.getItem(`ftb-theme:${sessionStorage.getItem('ftb-theme-active')}`))
  const before: string | null = await saved()

  const actionButton: (name: string) => Locator = (name: string): Locator => page.getByRole('button', { name, exact: true })
  async function openExportMenu(): Promise<void> {
    if (!await actionButton('Copy chart PHP config').isVisible()) await page.getByLabel('Export actions', { exact: true }).click()
    await expect(actionButton('Copy chart PHP config')).toBeVisible()
  }
  async function copyExport(name: string): Promise<string> {
    await openExportMenu()
    await actionButton(name).click()
    await expect(page.getByRole('status', { name: 'Export status' })).toContainText('copied to clipboard')
    return page.evaluate((): Promise<string> => navigator.clipboard.readText())
  }
  async function downloadExport(name: string, filename: string): Promise<string> {
    await openExportMenu()
    const pending: Promise<Download> = page.waitForEvent('download')
    await actionButton(name).click()
    const download: Download = await pending
    expect(download.suggestedFilename()).toBe(filename)
    return readFile((await download.path())!, 'utf8')
  }

  await openExportMenu()
  await expect(page.locator('[data-chart-export-guidance]')).toContainText('Without the mode-sync script, series colors use the light palette in both modes.')

  const config: string = await copyExport('Copy chart PHP config')
  expect(await downloadExport('Download chart PHP config', 'filament-theme-builder.php')).toBe(config)
  expect(config).toContain("'schemaVersion' => 1")
  expect(config).toContain("'appearance-line' => [")
  expect(config).toContain("'type' => 'bar'")
  expect(config).toContain("'label' => 'Native series'")
  expect(config).toContain("'label' => 'Explicit series'")
  for (const index of [0, 1]) for (const property of ['backgroundColor', 'borderColor']) {
    expect(config).toContain(`'${property === 'backgroundColor' ? 'background' : 'border'}' => '${datasetColor(lightChart, index, property)}'`)
    expect(config).toContain(`'${property === 'backgroundColor' ? 'background' : 'border'}' => '${datasetColor(darkChart, index, property)}'`)
  }
  expect(config).not.toMatch(/--chart-|\.fi-wi-|line-tension/)

  const trait: string = await copyExport('Copy chart trait')
  expect(await downloadExport('Download chart trait', 'InteractsWithFilamentThemeCharts.php')).toBe(trait)
  expect(trait).toContain('namespace App\\Filament\\Concerns;')
  expect(trait).toContain('trait InteractsWithFilamentThemeCharts')
  expect(trait).toContain('themeChartType(string $key, string $default): string')
  expect(trait).toContain('themeChartData(array $data, string $key): array')
  expect(trait).toContain("config('filament-theme-builder')")
  expect(trait).not.toMatch(/--chart-|\.fi-wi-|line-tension/)

  const modeSync: string = await copyExport('Copy chart mode-sync script')
  expect(await downloadExport('Download chart mode-sync script', 'filament-theme-chart-mode-sync.js')).toBe(modeSync)
  expect(modeSync).toContain('"schemaVersion":1')
  expect(modeSync).toContain('"appearance-line"')
  expect(modeSync).toContain('"label":"Native series"')
  expect(modeSync).toContain(`"background":"${datasetColor(darkChart, 0, 'backgroundColor')}"`)
  expect(modeSync).toContain('__filamentThemeBuilderChartModeSync')
  expect(modeSync).toContain('MutationObserver')
  expect(modeSync).not.toMatch(/\bimport\s|\brequire\s*\(|fetch\(|XMLHttpRequest|https?:\/\/|cdn\./i)

  const guidance: string = await copyExport('Copy chart installation guidance')
  expect(await downloadExport('Download chart installation guidance', 'filament-theme-chart-guidance.txt')).toBe(guidance)
  for (const fragment of [
    'config/filament-theme-builder.php',
    'app/Filament/Concerns/InteractsWithFilamentThemeCharts.php',
    'registered once per panel',
    'Unconfigured charts and unconfigured series remain unchanged',
    'Without the mode-sync script, series colors use the light palette in both modes.',
    'does not claim live dark series support without the mode-sync script',
    'Third-party Chart.js plugins',
    'per-scale',
    'stale',
  ]) expect(guidance).toContain(fragment)

  const css: string = await downloadExport('Download vanilla CSS', 'theme.css')
  expect(css).toContain('--chart-line-tension')
  expect(css).toContain('#123456')
  for (const color of ['#112233', '#223344', '#123abc', '#43cdef', '#445566', '#556677', '#99aabb', '#aabbcc']) expect(css).not.toContain(color)
  expect(css).not.toMatch(/appearance-line|appearance-bar|datasets|chart-type/i)

  expect(await saved()).toBe(before)
  expect(before).not.toBeNull()
})
