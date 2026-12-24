import { expect, test, type Frame, type Locator, type Page, type Request } from '@playwright/test'
import { refreshFtb056Auth, resetFtb056Preview } from './support/ftb-056-text-fixture'
import {
  CHART_FIXTURE_KEYS,
  CHART_FIXTURE_LABELS,
  CHART_FIXTURE_TYPES,
  chartSelector,
  currentPreviewFrame,
  openChartFixtures,
} from './support/chart-fixtures'
import { readNativeChart, readNativeChartLabels } from './support/chart-runtime'
import { journeyBudget } from './support/verification-timeouts'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway.')
test.setTimeout(journeyBudget.nativeChart)

const fixtureHeadings: readonly string[] = ['Line fixture', 'Bar fixture', 'Pie fixture', 'Doughnut fixture', 'Polar area fixture', 'Radar fixture', 'Scatter fixture', 'Bubble fixture']
const expectedData: Readonly<Record<string, readonly unknown[][]>> = {
  line: [[4, 7, 5, 9]],
  bar: [[3, 6, 4, 8], [2, 5, 6, 7]],
  pie: [[5, 3, 4, 2]],
  doughnut: [[4, 6, 2, 5]],
  polarArea: [[6, 2, 5, 3]],
  radar: [[5, 4, 3, 6], [4, 6, 5, 3]],
  scatter: [[{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 3 }, { x: 4, y: 6 }]],
  bubble: [[{ x: 1, y: 2, r: 5 }, { x: 2, y: 4, r: 7 }, { x: 3, y: 3, r: 4 }, { x: 4, y: 6, r: 6 }], [{ x: 1.5, y: 3, r: 6 }, { x: 2.5, y: 5, r: 8 }, { x: 3.5, y: 4, r: 5 }, { x: 4.5, y: 7, r: 7 }]],
}

function datasetValues(rendered: Record<string, unknown>): unknown[] {
  return (rendered.data as Array<Record<string, unknown>>).map((dataset: Record<string, unknown>): unknown => dataset.data)
}

test('renders all eight deterministic chart types, sparklines and the bounded chart-key map', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  const frame: Frame = await openChartFixtures(page)

  await expect(frame.locator('.fi-wi-chart')).toHaveCount(8)
  expect((await frame.locator('.fi-wi-chart .fi-section-header-heading').allTextContents()).map((text: string): string => text.trim())).toEqual(fixtureHeadings)
  for (const type of CHART_FIXTURE_TYPES) {
    const selector: string = chartSelector(type)
    await expect(frame.locator(selector), `${type} canvas`).toBeVisible()
    const rendered: Record<string, unknown> = await readNativeChart(frame, selector)
    expect(rendered.type, `${type} native type`).toBe(type)
    expect(datasetValues(rendered), `${type} deterministic datasets`).toEqual(expectedData[type])
    expect(await readNativeChartLabels(frame, selector), `${type} deterministic labels`).toEqual([...CHART_FIXTURE_LABELS])
  }

  await expect(frame.locator('.fi-wi-stats-overview-stat-chart canvas')).toHaveCount(2)
  const sparklines: Array<{ type: string; data: unknown[] }> = await frame.locator('.fi-wi-stats-overview-stat-chart canvas').evaluateAll((canvases: HTMLCanvasElement[]): Array<{ type: string; data: unknown[] }> => canvases.map((canvas: HTMLCanvasElement): { type: string; data: unknown[] } => {
    const root: Element | null = canvas.closest('[x-data]')
    const component: { getChart: () => { config: { type: string }; data: { datasets: Array<{ data: unknown[] }> } } | null } | undefined = root ? (window as Window & { Alpine?: { $data: (element: Element) => { getChart: () => { config: { type: string }; data: { datasets: Array<{ data: unknown[] }> } } | null } } }).Alpine?.$data(root) : undefined
    const chart: { config: { type: string }; data: { datasets: Array<{ data: unknown[] }> } } | null = component?.getChart() ?? null
    if (!chart) throw new Error('Native Filament sparkline has not initialized')
    return { type: chart.config.type, data: [...chart.data.datasets[0]!.data] }
  }))
  expect(sparklines).toEqual([
    { type: 'line', data: [2, 4, 6, 5, 7, 8, 9] },
    { type: 'line', data: [0, 1, 0, 2, 1, 3, 2] },
  ])
  await expect(frame.locator('.fi-wi-stats-overview-stat-chart-bg-color')).toHaveCount(2)

  await page.getByRole('tab', { name: 'Components', exact: true }).click()
  const inventory: Locator = page.locator('[data-chart-inventory-key]')
  await expect(inventory).toHaveCount(8, { timeout: 30_000 })
  const inventoryKeys: string[] = await inventory.evaluateAll((nodes: Element[]): string[] => nodes.map((node: Element): string => node.getAttribute('data-chart-inventory-key') ?? ''))
  expect(inventoryKeys).toEqual([...CHART_FIXTURE_KEYS])
})

test('reaches empty, collapsed, filtered and polling states without database changes', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)

  let frame: Frame = await openChartFixtures(page, 'empty')
  await expect(frame.locator('.fi-wi-chart .fi-empty-state')).toHaveCount(8)
  await expect(frame.getByText('No deterministic chart data').first()).toBeVisible()
  await expect(frame.getByText('No sparkline data').first()).toBeVisible()

  frame = await openChartFixtures(page, 'collapsed')
  const collapsible: Locator = frame.locator('.fi-wi-chart .fi-section.fi-collapsible')
  await expect(collapsible).toHaveCount(8)
  const firstSection: Locator = collapsible.first()
  await firstSection.locator('.fi-section-collapse-btn').click()
  await expect(firstSection).toHaveClass(/fi-collapsed/)
  await expect(firstSection.locator('.fi-section-collapse-btn')).toHaveAttribute('aria-expanded', 'false')

  frame = await openChartFixtures(page, 'filtered')
  const filters: Locator = frame.locator('.fi-wi-chart .fi-wi-chart-filter select')
  await expect(filters).toHaveCount(8)
  await filters.nth(0).selectOption('second')
  await filters.nth(1).selectOption('second')
  await expect.poll(async (): Promise<unknown> => datasetValues(await readNativeChart(frame, chartSelector('line')))).toEqual([[5, 9]])
  await expect.poll(async (): Promise<unknown[]> => readNativeChartLabels(frame, chartSelector('line'))).toEqual(['Wed', 'Thu'])
  await expect.poll(async (): Promise<unknown> => datasetValues(await readNativeChart(frame, chartSelector('bar')))).toEqual([[4, 8], [6, 7]])

  frame = await openChartFixtures(page, 'polling')
  const hasPolling: boolean = await frame.locator('.fi-wi-chart').first().evaluate((element: Element): boolean => [...element.querySelectorAll('*')].some((node: Element): boolean => [...node.attributes].some((attribute: Attr): boolean => attribute.name === 'wire:poll.2s' && attribute.value === 'updateChartData')))
  expect(hasPolling).toBe(true)
  await frame.evaluate((): void => { (window as Window & { __ftb074NoReload?: string }).__ftb074NoReload = 'alive' })

  await page.getByRole('tab', { name: 'Components', exact: true }).click()
  const linePanel: Locator = page.locator('[data-chart-inventory-key="fixture-line"]')
  await expect(linePanel).toBeVisible({ timeout: 30_000 })
  await linePanel.getByLabel('Series 0 background', { exact: true }).fill('#112233')
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, chartSelector('line'))).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#112233')

  let polls: number = 0
  const recordPoll: (request: Request) => void = (request: Request): void => {
    if (request.method() === 'POST' && request.url().includes('/livewire')) polls += 1
  }
  page.on('request', recordPoll)
  await expect.poll((): number => polls, { timeout: 10_000 }).toBeGreaterThan(0)
  page.off('request', recordPoll)
  await expect.poll(async (): Promise<unknown> => (((await readNativeChart(frame, chartSelector('line'))).data as Array<Record<string, unknown>>)[0])?.backgroundColor).toBe('#112233')
  expect(await frame.evaluate((): string | undefined => (window as Window & { __ftb074NoReload?: string }).__ftb074NoReload)).toBe('alive')
  expect((await currentPreviewFrame(page)).url()).toContain('/demo/admin/chart-fixtures-showcase?state=polling')
})

test('exposes structured chart Inspector targets and routes them to the matching controls', async ({ page }: { page: Page }): Promise<void> => {
  await refreshFtb056Auth(page)
  await resetFtb056Preview(page)
  const frame: Frame = await openChartFixtures(page)
  await page.evaluate((): void => {
    window.addEventListener('message', (event: MessageEvent): void => {
      const data: { type?: string; target?: unknown } = event.data as { type?: string; target?: unknown }
      if (data?.type === 'ftb:inspector:select') (window as Window & { __ftb074Evidence?: unknown }).__ftb074Evidence = data.target
    })
  })
  await page.getByRole('button', { name: 'Inspector', exact: true }).click()
  await frame.locator(chartSelector('line')).click()
  await expect.poll(async (): Promise<number> => page.evaluate((): number => {
    const evidence: { targetScope?: { kind?: string }; chartTargets?: unknown[] } | undefined = (window as Window & { __ftb074Evidence?: { targetScope?: { kind?: string }; chartTargets?: unknown[] } }).__ftb074Evidence
    return evidence?.targetScope?.kind === 'chart-surface' ? evidence.chartTargets?.length ?? 0 : 0
  })).toBeGreaterThanOrEqual(6)
  const lineEvidence: { targetScope?: { kind?: string }; chartTargets?: Array<{ id: string; chartKey?: string; seriesIndex?: number; label: string }> } = await page.evaluate((): { targetScope?: { kind?: string }; chartTargets?: Array<{ id: string; chartKey?: string; seriesIndex?: number; label: string }> } => (window as Window & { __ftb074Evidence?: { targetScope?: { kind?: string }; chartTargets?: Array<{ id: string; chartKey?: string; seriesIndex?: number; label: string }> } }).__ftb074Evidence ?? {})
  expect(lineEvidence.targetScope).toEqual({ kind: 'chart-surface' })
  expect(lineEvidence.chartTargets?.map((target: { id: string }): string => target.id)).toEqual([
    'chart.surface', 'chart.axes.x', 'chart.axes.y', 'chart.legend', 'chart.tooltip', 'chart.series.0',
  ])
  expect(lineEvidence.chartTargets?.every((target: { chartKey?: string }): boolean => target.chartKey === 'fixture-line')).toBe(true)
  await expect(page.getByText('Canvas-drawn points, bars, and arcs are not individual DOM targets.')).toBeVisible()

  await page.locator('[data-chart-inspector-target="chart.surface"]').first().click()
  await expect(page.getByRole('tab', { name: 'Components', exact: true })).toHaveAttribute('aria-selected', 'true')
  const surfaceControl: Locator = page.locator('[data-chart-inspector-target-control~="chart.surface"]')
  await expect(surfaceControl).toBeVisible()
  await expect(surfaceControl).toBeInViewport()
  await expect(surfaceControl).toBeFocused()

  await frame.locator(chartSelector('bar')).click()
  await expect.poll(async (): Promise<string | undefined> => page.evaluate((): string | undefined => {
    const evidence: { chartTargets?: Array<{ id: string; chartKey?: string }> } | undefined = (window as Window & { __ftb074Evidence?: { chartTargets?: Array<{ id: string; chartKey?: string }> } }).__ftb074Evidence
    return evidence?.chartTargets?.find((target: { id: string; chartKey?: string }): boolean => target.id === 'chart.series.1')?.chartKey
  })).toBe('fixture-bar')
  await expect(page.getByText('Canvas-drawn points, bars, and arcs are not individual DOM targets.')).toBeVisible()
  await page.locator('[data-chart-inspector-target="chart.series.1"]').first().click()
  await expect(page.getByRole('tab', { name: 'Components', exact: true })).toHaveAttribute('aria-selected', 'true')
  const seriesControl: Locator = page.locator('[data-chart-target-chart-key="fixture-bar"][data-chart-inspector-target-control="chart.series.1"]')
  await expect(seriesControl).toBeVisible()
  await expect(seriesControl).toBeInViewport()
  await expect(seriesControl).toBeFocused()
})
