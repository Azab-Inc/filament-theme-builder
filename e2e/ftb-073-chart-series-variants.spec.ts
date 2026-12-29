import { expect, test, type Download, type Frame, type Locator, type Page, type Request } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { refreshFtb056Auth, resetFtb056Preview, switchFtb056Mode } from './support/ftb-056-text-fixture'
import { observeCoverage } from './support/coverage-observation'
import { openNativeCharts } from './support/native-chart-fixture'
import { journeyBudget } from './support/verification-timeouts'
import { readNativeChart, readNativeChartOption } from './support/chart-runtime'
import { demoBaseUrl } from './urls'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway.')
test.setTimeout(journeyBudget.nativeChart)

const lineSelector: string = '.fi-wi-chart [data-chart-type="line"] canvas'
const barSelector: string = '.fi-wi-chart [data-chart-type="bar"] canvas'
const pointSelector: string = '.fi-wi-chart [data-chart-type="scatter"] canvas'

function chartValues(rendered: Record<string, unknown>): Array<Record<string, unknown>> {
  return (rendered.data as Array<Record<string, unknown>>).map((dataset: Record<string, unknown>): Record<string, unknown> => ({ label: dataset.label, data: dataset.data }))
}

function isStatsPoll(body: string): boolean {
  try {
    const parsed: { components?: Array<{ snapshot?: string; calls?: Array<{ metadata?: { type?: string } }> }> } = JSON.parse(body) as { components?: Array<{ snapshot?: string; calls?: Array<{ metadata?: { type?: string } }> }> }
    return Array.isArray(parsed.components) && parsed.components.length > 0 && parsed.components.every((component: { snapshot?: string; calls?: Array<{ metadata?: { type?: string } }> }): boolean =>
      String(component.snapshot ?? '').includes('CommerceStatsOverviewWidget')
      && (component.calls ?? []).every((call: { metadata?: { type?: string } }): boolean => call.metadata?.type === 'poll'))
  } catch { return false }
}

function chartPanel(page: Page, key: string): Locator {
  return page.locator(`[data-chart-inventory-key="${key}"]`)
}

async function chartLabels(frame: Frame, selector: string): Promise<unknown[]> {
  return frame.locator(selector).first().evaluate((canvas: HTMLCanvasElement): unknown[] => {
    const root: Element | null = canvas.closest('[x-data]')
    const component: { getChart: () => { data: { labels: unknown[] } } | null } | undefined = root ? (window as Window & { Alpine?: { $data: (element: Element) => { getChart: () => { data: { labels: unknown[] } } | null } } }).Alpine?.$data(root) : undefined
    return [...(component?.getChart()?.data.labels ?? [])]
  })
}

test('edits chart series palettes and types through the native Chart.js instances without reloading', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  await page.getByRole('tab', { name: 'Components', exact: true }).click()
  const frame: Frame = await openNativeCharts(page)
  const linePanel: Locator = chartPanel(page, 'appearance-line')
  const barPanel: Locator = chartPanel(page, 'appearance-bar')
  const pointPanel: Locator = chartPanel(page, 'appearance-point')
  await expect(linePanel).toBeVisible({ timeout: 30_000 })
  await expect(barPanel).toBeVisible()
  await expect(pointPanel).toBeVisible()
  await expect(page.getByText('Requires generated chart integration (PHP chart config and mode-sync asset; see export guidance).')).toBeVisible()

  const initialLine: Record<string, unknown> = await readNativeChart(frame, lineSelector)
  const initialLabels: unknown[] = await chartLabels(frame, lineSelector)
  const initialPoint: Record<string, unknown> = await readNativeChart(frame, pointSelector)
  const pointBorder: Locator = pointPanel.getByLabel('Series 0 border', { exact: true })
  await pointBorder.fill('#556677')
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, pointSelector)).data as Array<Record<string, unknown>>)[0])?.pointBackgroundColor).toBe('#556677')
  await pointPanel.getByRole('button', { name: 'Reset Series 0 border', exact: true }).click()
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, pointSelector)).data as Array<Record<string, unknown>>)[0])?.pointBackgroundColor).toBeUndefined()
  await frame.evaluate((): void => { (window as Window & { __ftb073NoReload?: string }).__ftb073NoReload = 'alive' })
  const mutations: string[] = []
  const recordRequest: (request: Request) => void = (request: Request): void => {
    if (request.method() === 'GET') return
    if (request.url().includes('/livewire') && isStatsPoll(request.postData?.() ?? '')) return
    mutations.push(`${request.method()} ${request.url()}`)
  }
  page.on('request', recordRequest)

  const seriesInput: (panel: Locator, index: number, label: string) => Locator = (panel: Locator, index: number, label: string): Locator => panel.getByLabel(`Series ${index} ${label}`, { exact: true })
  await seriesInput(linePanel, 0, 'background').fill('#112233')
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, lineSelector)).data && ((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0]?.backgroundColor).toBe('#112233')
  await expect(seriesInput(linePanel, 0, 'background')).toHaveValue('#112233')
  observeCoverage('dashboard.chart.series','renderer','Light','paint')
  await seriesInput(linePanel, 0, 'border').fill('#223344')
  await seriesInput(linePanel, 0, 'point background').fill('#334455')
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.pointBackgroundColor).toBe('#334455')
  await seriesInput(linePanel, 1, 'background').fill('#123abc')
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[1])?.backgroundColor).toBe('#123abc')
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.borderColor).toBe('#223344')

  await switchFtb056Mode(page, 'Dark')
  await seriesInput(linePanel, 0, 'background').fill('#445566')
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#445566')
  await switchFtb056Mode(page, 'Light')
  observeCoverage('dashboard.chart.series','renderer','Dark','paint')
  await expect(seriesInput(linePanel, 0, 'background')).toHaveValue('#112233')
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#112233')
  const initialDatasets: Array<Record<string, unknown>> = (initialLine.data as Array<Record<string, unknown>>).map((dataset: Record<string, unknown>): Record<string, unknown> => ({ label: dataset.label, data: dataset.data }))
  await frame.locator(lineSelector).first().evaluate((canvas: HTMLCanvasElement, datasets: Array<Record<string, unknown>>): void => {
    const root: Element | null = canvas.closest('[x-data]')
    const component: { updateChartData: (data: unknown) => void; getChart: () => { data: { labels: unknown[] } } } | undefined = root ? (window as Window & { Alpine?: { $data: (element: Element) => { updateChartData: (data: unknown) => void; getChart: () => { data: { labels: unknown[] } } } } }).Alpine?.$data(root) : undefined
    if (!component) throw new Error('Native chart component unavailable')
    component.updateChartData({
      labels: [...component.getChart().data.labels],
      datasets: datasets.map((dataset: Record<string, unknown>, index: number): Record<string, unknown> => index === 0
        ? { ...dataset, backgroundColor: '#abcdef' }
        : { ...dataset, borderColor: '#d97706', backgroundColor: '#fef3c7' }),
    })
  }, initialDatasets)
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#112233')
  expect(chartValues(await readNativeChart(frame, lineSelector))).toEqual(chartValues(initialLine))
  await switchFtb056Mode(page, 'Dark')
  await linePanel.getByRole('button', { name: 'Reset Series 0 background', exact: true }).click()
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#112233')
  await expect(seriesInput(linePanel, 0, 'background')).toHaveValue('#112233')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#445566')
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, lineSelector)).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#112233')
  await switchFtb056Mode(page, 'Light')

  await barPanel.getByLabel('Series 0 hover background', { exact: true }).fill('#778899')
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, barSelector)).data as Array<Record<string, unknown>>)[0])?.hoverBackgroundColor).toBe('#778899')
  await barPanel.getByRole('button', { name: 'Reset Series 0 hover background', exact: true }).click()
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, barSelector)).data as Array<Record<string, unknown>>)[0])?.hoverBackgroundColor).toBeUndefined()

  const lineTypeSelect: Locator = linePanel.getByRole('combobox', { name: 'Chart type for appearance-line', exact: true })
  await lineTypeSelect.selectOption('scatter')
  await expect(linePanel.locator('[data-chart-type-warning]')).toContainText('incompatible')
  await expect(lineTypeSelect).toHaveValue('')
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, lineSelector)).type).toBe('line')

  for (const type of ['bar', 'pie', 'doughnut', 'polarArea', 'radar', 'line'] as const) {
    await lineTypeSelect.selectOption(type)
    await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, lineSelector)).type, { message: `line chart switches to ${type}` }).toBe(type)
    const rendered: Record<string, unknown> = await readNativeChart(frame, lineSelector)
    expect(chartValues(rendered)).toEqual(chartValues(initialLine))
    expect(await chartLabels(frame, lineSelector)).toEqual(initialLabels)
    if (type === 'pie' || type === 'bar') {
      expect((rendered.data as Array<Record<string, unknown>>)[0]?.backgroundColor).toBe('#112233')
    }
  }
  expect(await readNativeChartOption(frame, lineSelector, ['scales', 'x', 'display'])).not.toBe(false)
  expect(await readNativeChartOption(frame, lineSelector, ['scales', 'y', 'display'])).not.toBe(false)
  await lineTypeSelect.selectOption('')
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, lineSelector)).type).toBe('line')
  await expect(lineTypeSelect).toHaveValue('')

  const pointTypeSelect: Locator = pointPanel.getByRole('combobox', { name: 'Chart type for appearance-point', exact: true })
  await pointTypeSelect.selectOption('bubble')
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, pointSelector)).type).toBe('bubble')
  expect(chartValues(await readNativeChart(frame, pointSelector))).toEqual(chartValues(initialPoint))
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, pointSelector)).type).toBe('scatter')
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, pointSelector)).type).toBe('bubble')
  await pointTypeSelect.selectOption('scatter')
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, pointSelector)).type).toBe('scatter')
  await pointTypeSelect.selectOption('pie')
  await expect(pointPanel.locator('[data-chart-type-warning]')).toContainText('incompatible')
  await expect.poll(async (): Promise<unknown> => (await readNativeChart(frame, pointSelector)).type).toBe('scatter')

  page.off('request', recordRequest)
  expect(mutations).toEqual([])
  expect(await frame.evaluate((): string | undefined => (window as Window & { __ftb073NoReload?: string }).__ftb073NoReload)).toBe('alive')
  expect(frame.url()).toContain(`${new URL(demoBaseUrl).host}/demo/admin/chart-appearance-showcase`)

  await page.getByLabel('Export actions', { exact: true }).click()
  const jsonPending: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export theme JSON', exact: true }).click()
  const jsonDownload: Download = await jsonPending
  const exported: Record<string, unknown> = JSON.parse(await readFile((await jsonDownload.path())!, 'utf8')) as Record<string, unknown>
  expect(exported).toMatchObject({
    schemaVersion: 11,
    charts: {
      'appearance-line': {
        series: {
          '0': { label: 'Native series', light: { background: '#112233', border: '#223344', pointBackground: '#334455' } },
          '1': { label: 'Explicit series', light: { background: '#123abc' } },
        },
      },
      'appearance-point': { type: 'scatter' },
    },
  })
  await page.getByLabel('Export actions', { exact: true }).click()
  const cssPending: Promise<Download> = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download vanilla CSS', exact: true }).click()
  const cssDownload: Download = await cssPending
  const css: string = await readFile((await cssDownload.path())!, 'utf8')
  expect(css).not.toMatch(/#112233|#223344|#334455|#445566|#123abc|#778899|appearance-line|appearance-point|datasets|chart-type/i)
  observeCoverage('dashboard.chart.series','renderer','both','export')
})
