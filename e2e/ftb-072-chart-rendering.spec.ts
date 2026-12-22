import { expect, test, type Frame, type Page, type Download } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { refreshFtb056Auth, resetFtb056Preview, gotoFtb056Frame, switchFtb056Mode } from './support/ftb-056-text-fixture'
import { openNativeCharts } from './support/native-chart-fixture'
import { journeyBudget } from './support/verification-timeouts'
import { readNativeChart, readNativeChartOption, readNativeChartRadius } from './support/chart-runtime'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway.')
test.setTimeout(journeyBudget.nativeChart)

test('all native chart and sparkline appearance controls render and export without renderer mutations', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  await page.getByRole('tab', { name: 'Components', exact: true }).click()
  const frame: Frame = await openNativeCharts(page)
  const line: string = '.fi-wi-chart [data-chart-type="line"] canvas'
  const bar: string = '.fi-wi-chart [data-chart-type="bar"] canvas'
  await expect(frame.locator(line)).toBeVisible()
  const initial: Record<string, unknown> = await readNativeChart(frame, line)
  for (const [label, selector] of [
    ['Chart fallback fill', '.fi-wi-chart-bg-color'], ['Chart fallback border', '.fi-wi-chart-border-color'], ['Chart grid color', '.fi-wi-chart-grid-color'], ['Chart text color', '.fi-wi-chart-text-color'],
    ['Chart tooltip background', '.fi-wi-chart-tooltip-bg-color'], ['Chart tooltip text', '.fi-wi-chart-tooltip-text-color'], ['Chart tooltip border', '.fi-wi-chart-tooltip-border-color'],
    ['Sparkline fill color', '.fi-wi-stats-overview-stat-chart-bg-color'], ['Sparkline border color', '.fi-wi-stats-overview-stat-chart-border-color'],
  ] as const) {
    await page.getByLabel(label, { exact: true }).fill('#123456')
    await expect(frame.locator(selector).first()).toHaveCSS('color', 'rgb(18, 52, 86)')
  }
  for (const [label, value, key, property] of [
    ['Chart border width', '3', 'borderWidth', '--chart-border-width'], ['Chart line tension', '0.5', 'tension', '--chart-line-tension'], ['Chart point radius', '5', 'pointRadius', '--chart-point-radius'],
    ['Chart legend swatch width', '18', 'plugins.legend.labels.boxWidth', '--chart-legend-box-width'], ['Chart legend swatch radius', '6', 'plugins.legend.labels.borderRadius', '--chart-legend-border-radius'],
    ['Chart tooltip corner radius', '8', 'plugins.tooltip.cornerRadius', '--chart-tooltip-corner-radius'], ['Chart tooltip border width', '2', 'plugins.tooltip.borderWidth', '--chart-tooltip-border-width'],
  ] as const) {
    const started: number = performance.now()
    try {
      await page.getByLabel(label, { exact: true }).fill(value)
      await expect.poll((): Promise<string> => frame.locator(line).evaluate((canvas: HTMLCanvasElement, name: string): string => getComputedStyle(canvas.closest('[x-data]')!).getPropertyValue(name).trim(), property), { message: `${label} reaches the native chart root` }).toBe(value)
      await expect.poll((): Promise<unknown> => readNativeChartOption(frame, line, key.split('.')), { message: `${label} is consumed by the native chart` }).toBe(Number(value))
    } catch (error: unknown) {
      const diagnostic: string = JSON.stringify({ label, property, key, requested: value, elapsedMs: performance.now() - started,
        native: await readNativeChartOption(frame, line, key.split('.')).catch((): null => null),
        ...await readNativeChartRadius(frame, line, property).catch((): Record<string, unknown> => ({ unavailable: true })) })
      await test.info().attach('native-chart-radius', { body: diagnostic, contentType: 'application/json' })
      console.info(`Native radius diagnostic: ${diagnostic}`)
      throw error
    }
  }
  await expect.poll(async (): Promise<unknown> => (await readNativeChartRadius(frame, line)).renderedRadius).toEqual([5, 5, 5, 5])
  await page.getByRole('combobox', { name: 'Chart point style', exact: true }).selectOption('triangle')
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, line)).pointStyle).toBe('triangle')
  await page.getByRole('combobox', { name: 'Inspect applicability for', exact: true }).selectOption('bar')
  await expect(page.getByLabel('Chart line tension', { exact: true })).toBeDisabled()
  await page.getByLabel('Chart bar border radius', { exact: true }).fill('9')
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, bar)).barRadius).toBe(9)
  await page.getByRole('button', { name: 'Reset Chart bar border radius', exact: true }).click()
  await expect.poll((): Promise<unknown> => readNativeChartOption(frame, bar, ['borderRadius'])).toBe(2)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect.poll((): Promise<unknown> => readNativeChartOption(frame, bar, ['borderRadius'])).toBe(9)
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await expect.poll((): Promise<unknown> => readNativeChartOption(frame, bar, ['borderRadius'])).toBe(2)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect.poll((): Promise<unknown> => readNativeChartOption(frame, bar, ['borderRadius'])).toBe(9)
  await page.getByLabel('Sparkline border width', { exact: true }).fill('4')
  await page.getByLabel('Sparkline line tension', { exact: true }).fill('0.8')
  await page.getByRole('combobox', { name: 'Sparkline fill target', exact: true }).selectOption('none')
  const sparkline: string = '.fi-wi-stats-overview-stat-chart canvas'
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, sparkline)).data).toEqual(expect.arrayContaining([expect.objectContaining({ borderWidth: 4, tension: 0.8, fill: false, backgroundColor: 'rgb(18, 52, 86)', borderColor: 'rgb(18, 52, 86)' })]))
  const rendered: Record<string, unknown> = await readNativeChart(frame, line)
  expect(rendered).toMatchObject({ type: 'line', background: 'rgb(18, 52, 86)', border: 'rgb(18, 52, 86)', color: 'rgb(18, 52, 86)', tooltipBackground: 'rgb(18, 52, 86)', tooltipColor: 'rgb(18, 52, 86)', tooltipBorder: 'rgb(18, 52, 86)' })
  expect((rendered.data as Array<Record<string, unknown>>)[0]!.data).toEqual((initial.data as Array<Record<string, unknown>>)[0]!.data)
  expect((rendered.data as Array<Record<string, unknown>>)[1]).toEqual((initial.data as Array<Record<string, unknown>>)[1])
  await expect.poll((): Promise<unknown> => readNativeChartOption(frame, line, ['scales', 'y', 'grid', 'color'])).toBe('rgb(18, 52, 86)')
  await switchFtb056Mode(page, 'Dark')
  await page.getByLabel('Sparkline line tension', { exact: true }).fill('0.2')
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, sparkline)).data).toEqual(expect.arrayContaining([expect.objectContaining({ tension: 0.2 })]))
  await page.getByLabel('Chart grid color', { exact: true }).fill('#abcdef')
  await expect(frame.locator('.fi-wi-chart-grid-color').first()).toHaveCSS('color', 'rgb(171, 205, 239)')
  await switchFtb056Mode(page, 'Light')
  await expect(page.getByLabel('Sparkline line tension', { exact: true })).toHaveValue('0.8')
  await expect(frame.locator('.fi-wi-chart-grid-color').first()).toHaveCSS('color', 'rgb(18, 52, 86)')
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, sparkline)).data).toEqual(expect.arrayContaining([expect.objectContaining({ tension: 0.8 })]))
  await page.getByLabel('Export actions', { exact: true }).click()
  const pending: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download vanilla CSS', exact: true }).click()
  const download: Download = await pending
  const css: string = await readFile((await download.path())!, 'utf8')
  expect(css).toContain('--chart-bar-border-radius: 9')
  expect(css).toContain('--stat-chart-fill: none')
  expect(css).not.toMatch(/datasets|chart-type|yAxisID/)
  await page.reload()
  await page.getByRole('tab', { name: 'Components', exact: true }).click()
  await expect(page.getByLabel('Sparkline line tension', { exact: true })).toHaveValue('0.8')
})
