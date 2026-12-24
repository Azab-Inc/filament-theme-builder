import { describe, expect, it, vi, type Mock } from 'vitest'
import createPreviewChartRenderer from '../../../demo/resources/js/preview-chart-renderer.mjs'
import { deriveChartProjection } from '@/utils/chart-projection'
import type { ChartThemeState } from '@/models/chart-theme.model'

type TestSupport = {
  Variants: { types: string[]; colorFields: string[]; limits: { maxCharts: number; maxSeries: number; maxLabelLength: number; maxKeyLength: number }; chartKeyPattern: string; seriesIndexPattern: string }
  FakeDataset: Record<string, unknown>
  FakeData: { labels: string[]; datasets: Array<Record<string, unknown>> }
  FakeChart: {
    canvas: { chart: TestSupport['FakeChart'] | null; style: Record<string, never> }
    config: { type: string }
    data: TestSupport['FakeData']
    options: Record<string, unknown>
    updates: string[]
    destroyed: boolean
    update: (mode: string) => void
    destroy: () => void
  }
  FakeComponent: {
    $el: { tagName: string }
    $refs: { canvas: TestSupport['FakeChart']['canvas']; tooltipBackgroundColorElement: Record<string, never> }
    getChart: () => TestSupport['FakeChart'] | null
    getChartColors: () => Record<string, string>
    getChartCustomProperties: () => Record<string, number | string>
    getSurroundingBackgroundColor: () => string
    updateChartData: (newData: TestSupport['FakeData']) => void
  }
  Harness: {
    renderer: ReturnType<typeof createPreviewChartRenderer>
    component: TestSupport['FakeComponent']
    canvas: TestSupport['FakeChart']['canvas']
    root: { querySelector: () => TestSupport['FakeChart']['canvas'] }
    initialData: TestSupport['FakeData']
    notify: Mock<(charts: Array<{ key: string; type: string; nativeType: string; series: Array<{ index: number; label: string; shape: string }> }>) => void>
    warn: Mock<(...args: unknown[]) => void>
    chart: () => TestSupport['FakeChart']
    instances: () => TestSupport['FakeChart'][]
  }
}

const variants: TestSupport['Variants'] = {
  types: ['line', 'bar', 'pie', 'doughnut', 'polarArea', 'radar', 'scatter', 'bubble'],
  colorFields: ['background', 'border', 'pointBackground', 'pointBorder', 'hoverBackground', 'hoverBorder'],
  limits: { maxCharts: 16, maxSeries: 32, maxLabelLength: 120, maxKeyLength: 64 },
  chartKeyPattern: '^[a-z][a-z0-9-]{0,63}$',
  seriesIndexPattern: '^(?:0|[1-9]\\d?)$',
}

function createHarness(initialType: string = 'line', fixtureData?: TestSupport['FakeData']): TestSupport['Harness'] {
  const instances: TestSupport['FakeChart'][] = []
  class Chart {
    static overrides: Record<string, unknown> = { pie: { plugins: { legend: { labels: { generateLabels: (): Array<Record<string, string>> => [{ fillStyle: '#fef3c7' }] } } } } }
    static getChart(canvas: { chart: TestSupport['FakeChart'] | null }): TestSupport['FakeChart'] | null { return canvas.chart }
    canvas: { chart: TestSupport['FakeChart'] | null; style: Record<string, never> }
    config: { type: string }
    data: TestSupport['FakeData']
    options: Record<string, unknown>
    updates: string[] = []
    destroyed: boolean = false
    constructor(canvas: { chart: TestSupport['FakeChart'] | null; style: Record<string, never> }, config: { type: string; data: TestSupport['FakeData']; options: Record<string, unknown> }) {
      this.canvas = canvas
      this.config = { type: config.type }
      this.data = config.data
      this.options = config.options
      canvas.chart = this as unknown as TestSupport['FakeChart']
      instances.push(this as unknown as TestSupport['FakeChart'])
    }
    update(mode: string): void { this.updates.push(mode) }
    destroy(): void { this.destroyed = true; if (this.canvas.chart === (this as unknown as TestSupport['FakeChart'])) this.canvas.chart = null }
  }

  const canvas: TestSupport['FakeChart']['canvas'] = { chart: null as TestSupport['FakeChart'] | null, style: {} }
  const root: { querySelector: () => TestSupport['FakeChart']['canvas'] } = { querySelector: (): TestSupport['FakeChart']['canvas'] => canvas }
  const getChart: () => TestSupport['FakeChart'] | null = (): TestSupport['FakeChart'] | null => canvas.chart
  const component: TestSupport['FakeComponent'] = {
    $el: { tagName: 'DIV' },
    $refs: { canvas, tooltipBackgroundColorElement: {} },
    getChart,
    getChartColors: (): Record<string, string> => ({ backgroundColor: '#ffffff', borderColor: '#111111', textColor: '#222222', gridColor: '#333333', tooltipBackgroundColor: '#444444', tooltipTextColor: '#555555', tooltipBorderColor: '#666666' }),
    getChartCustomProperties: (): Record<string, number | string> => ({ lineTension: 0, pointStyle: 'circle', barBorderRadius: 2, tooltipCornerRadius: 4, tooltipBorderWidth: 0, legendBorderRadius: 2, legendBoxWidth: 12, borderWidth: 2, pointRadius: 2 }),
    getSurroundingBackgroundColor: (): string => '#ffffff',
    updateChartData(newData: TestSupport['FakeData']): void {
      const chart: TestSupport['FakeChart'] | null = getChart()
      if (!chart) return
      chart.data = newData
      chart.update('resize')
    },
  }
  const initialData: TestSupport['FakeData'] = fixtureData ?? {
    labels: ['Mon', 'Tue', 'Wed'],
    datasets: [
      { label: 'Native series', data: [1, 2, 3], backgroundColor: '#fef3c7', borderColor: '#d97706' },
      { label: 'Second series', data: [2, 3, 4] },
    ],
  }
  void new Chart(canvas, { type: initialType, data: structuredClone(initialData), options: { animation: {}, plugins: { legend: { labels: {} } }, scales: { x: { grid: {} }, y: { grid: {} } } } }) as unknown as TestSupport['FakeChart']

  const notify: TestSupport['Harness']['notify'] = vi.fn<(charts: Array<{ key: string; type: string; nativeType: string; series: Array<{ index: number; label: string; shape: string }> }>) => void>()
  const warn: TestSupport['Harness']['warn'] = vi.fn<(...args: unknown[]) => void>()
  const documentStub: { querySelectorAll: () => Array<typeof root> } = { querySelectorAll: (): Array<typeof root> => [root] }
  const windowStub: { location: { pathname: string }; Alpine: { $data: () => TestSupport['FakeComponent'] }; getComputedStyle: () => Record<string, string>; filamentChartJsPlugins: Array<never> } = {
    location: { pathname: '/demo/admin' },
    Alpine: { $data: (): TestSupport['FakeComponent'] => component },
    getComputedStyle: (): Record<string, string> => ({ fontFamily: 'system-ui' }),
    filamentChartJsPlugins: [],
  }
  const renderer: ReturnType<typeof createPreviewChartRenderer> = createPreviewChartRenderer({
    document: documentStub as unknown as Document,
    window: windowStub as unknown as Window,
    fixtures: { contract: 'ftb-demo-chart-fixtures@1', schemaVersion: 1, pages: { '/demo/admin': ['revenue-orders'] }, charts: { 'revenue-orders': { label: 'Revenue', type: 'line', series: ['Native series', 'Second series'] } } },
    variants,
    notify,
    warn,
  })
  return {
    renderer,
    component,
    canvas,
    root,
    initialData,
    notify,
    warn,
    chart: (): TestSupport['FakeChart'] => canvas.chart!,
    instances: (): TestSupport['FakeChart'][] => instances,
  }
}

const projectionFor: (charts: ChartThemeState, mode?: 'light' | 'dark') => unknown = (charts: ChartThemeState, mode: 'light' | 'dark' = 'light'): unknown => deriveChartProjection(charts, mode)

describe('preview chart renderer application', (): void => {
  it('discovers Chart.getChart datasets, applies series palettes, resets native colors and logs label mismatch skips', (): void => {
    const harness: TestSupport['Harness'] = createHarness()
    harness.renderer.sync()
    expect(harness.notify).toHaveBeenLastCalledWith([expect.objectContaining({
      key: 'revenue-orders',
      type: 'line',
      nativeType: 'line',
      series: [{ index: 0, label: 'Native series', shape: 'number' }, { index: 1, label: 'Second series', shape: 'number' }],
    })])

    harness.renderer.setProjection(projectionFor({ 'revenue-orders': { series: { '0': { label: 'Native series', light: { background: '#112233' } } } } }))
    expect(harness.chart().data.datasets[0]?.backgroundColor).toBe('#112233')
    expect(harness.chart().updates).toContain('resize')

    harness.renderer.setProjection(projectionFor({ 'revenue-orders': { series: { '0': { label: 'Wrong label', light: { background: '#445566' } } } } }))
    expect(harness.chart().data.datasets[0]?.backgroundColor).toBe('#fef3c7')
    expect(harness.warn).toHaveBeenCalledWith(expect.stringContaining('label guard mismatch'))

    harness.renderer.setProjection(projectionFor({}))
    expect(harness.chart().data.datasets[0]?.backgroundColor).toBe('#fef3c7')
    expect(harness.chart().data.datasets[1]?.backgroundColor).toBeUndefined()
  })


  it('projects structured chart targets for managed fixture keys and generic targets for unavailable keys', (): void => {
    const harness: TestSupport['Harness'] = createHarness()
    harness.renderer.sync()
    expect(harness.renderer.targetsFor(harness.root)).toEqual([
      { id: 'chart.surface', label: 'Chart surface (background and border)', chartKey: 'revenue-orders' },
      { id: 'chart.axes.x', label: 'X axis (grid and text)', chartKey: 'revenue-orders' },
      { id: 'chart.axes.y', label: 'Y axis (grid and text)', chartKey: 'revenue-orders' },
      { id: 'chart.legend', label: 'Legend swatches', chartKey: 'revenue-orders' },
      { id: 'chart.tooltip', label: 'Tooltip (background, text, and border)', chartKey: 'revenue-orders' },
      { id: 'chart.series.0', label: 'Series 0: Native series', chartKey: 'revenue-orders', seriesIndex: 0 },
      { id: 'chart.series.1', label: 'Series 1: Second series', chartKey: 'revenue-orders', seriesIndex: 1 },
    ])
    expect(harness.renderer.targetsFor({ unrelated: true })).toEqual([
      { id: 'chart.surface', label: 'Chart surface (background and border)' },
      { id: 'chart.axes.x', label: 'X axis (grid and text)' },
      { id: 'chart.axes.y', label: 'Y axis (grid and text)' },
      { id: 'chart.legend', label: 'Legend swatches' },
      { id: 'chart.tooltip', label: 'Tooltip (background, text, and border)' },
    ])
  })

  it('recreates incompatible type changes with Filament-compatible defaults while preserving data and safe options', (): void => {
    const harness: TestSupport['Harness'] = createHarness()
    harness.renderer.sync()
    harness.renderer.setProjection(projectionFor({ 'revenue-orders': { type: 'bar', series: { '0': { light: { background: '#112233' } } } } }))
    const recreated: TestSupport['FakeChart'] = harness.chart()
    expect(recreated.config.type).toBe('bar')
    expect(recreated.data.labels).toEqual(['Mon', 'Tue', 'Wed'])
    expect(recreated.data.datasets.map((dataset: TestSupport['FakeDataset']): unknown => dataset.data)).toEqual([[1, 2, 3], [2, 3, 4]])
    expect(recreated.data.datasets[0]?.backgroundColor).toBe('#112233')
    expect(recreated.data.datasets[0]?.backgroundColor).not.toBe('#fef3c7')
    expect(recreated.options).toMatchObject({ backgroundColor: '#ffffff', borderColor: '#111111', color: '#222222', borderWidth: 2 })
    expect(recreated.updates).toContain('resize')
    expect(harness.instances()).toHaveLength(2)

    harness.renderer.setProjection(projectionFor({ 'revenue-orders': { series: { '0': { light: { background: '#112233' } } } } }))
    expect(harness.renderer.inventory()[0]).toMatchObject({ type: 'line', nativeType: 'line' })

    harness.renderer.setProjection(projectionFor({ 'revenue-orders': { type: 'pie' } }))
    expect(harness.chart().config.type).toBe('pie')
    expect((harness.chart().options as { scales?: { x?: { display?: boolean } } }).scales?.x?.display).toBe(false)

    harness.renderer.setProjection(projectionFor({ 'revenue-orders': { type: 'line' } }))
    expect(harness.chart().config.type).toBe('line')
    const restoredScales: { x?: { display?: boolean }; y?: { display?: boolean } } | undefined = (harness.chart().options as { scales?: { x?: { display?: boolean }; y?: { display?: boolean } } }).scales
    expect(restoredScales?.x?.display).not.toBe(false)
    expect(restoredScales?.y?.display).not.toBe(false)
  })

  it('maps scatter border colors onto point background colors and restores explicit point/background combinations', (): void => {
    const harness: TestSupport['Harness'] = createHarness('scatter', {
      labels: ['A'],
      datasets: [
        { label: 'Native series', data: [{ x: 1, y: 2, r: 3 }] },
        { label: 'Second series', data: [{ x: 2, y: 3, r: 4 }] },
      ],
    })
    harness.renderer.sync()
    harness.renderer.setProjection(projectionFor({ 'revenue-orders': { series: { '0': { light: { border: '#123456' } } } } }))
    expect(harness.chart().data.datasets[0]?.borderColor).toBe('#123456')
    expect(harness.chart().data.datasets[0]?.pointBackgroundColor).toBe('#123456')

    harness.renderer.setProjection(projectionFor({ 'revenue-orders': { series: { '0': { light: { border: '#123456', pointBackground: '#abcdef' } } } } }))
    expect(harness.chart().data.datasets[0]?.borderColor).toBe('#123456')
    expect(harness.chart().data.datasets[0]?.pointBackgroundColor).toBe('#abcdef')

    harness.renderer.setProjection(projectionFor({}))
    expect(harness.chart().data.datasets[0]?.borderColor).toBeUndefined()
    expect(harness.chart().data.datasets[0]?.pointBackgroundColor).toBeUndefined()
  })

  it('warns and skips a type change incompatible with the current dataset shape', (): void => {
    const harness: TestSupport['Harness'] = createHarness()
    harness.renderer.sync()
    harness.renderer.setProjection(projectionFor({ 'revenue-orders': { type: 'scatter' } }))
    expect(harness.chart().config.type).toBe('line')
    expect(harness.warn).toHaveBeenCalledWith(expect.stringContaining('incompatible'))
  })

  it('re-applies the projection after native chart data updates without triggering requests', (): void => {
    const harness: TestSupport['Harness'] = createHarness()
    harness.renderer.sync()
    harness.renderer.setProjection(projectionFor({ 'revenue-orders': { series: { '0': { label: 'Native series', light: { background: '#112233' } } } } }))
    const updated: TestSupport['FakeData'] = {
      labels: ['Thu', 'Fri'],
      datasets: [
        { label: 'Native series', data: [4, 5], backgroundColor: '#abcdef' },
        { label: 'Second series', data: [5, 6] },
      ],
    }
    harness.component.updateChartData(updated)
    expect(harness.chart().data.datasets[0]?.backgroundColor).toBe('#112233')
    expect(harness.chart().data.labels).toEqual(['Thu', 'Fri'])
    harness.renderer.setProjection(projectionFor({}))
    expect(harness.chart().data.datasets[0]?.backgroundColor).toBe('#abcdef')
    expect(harness.chart().updates).toContain('resize')
  })
})
