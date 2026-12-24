import type { Frame } from '@playwright/test'
import type { ChartRuntime } from './chart-runtime.model'

export async function readNativeChart(frame: Frame, selector: string): Promise<Record<string, unknown>> {
  return frame.locator(selector).first().evaluate((canvas: HTMLCanvasElement): Record<string, unknown> => {
    const root: Element | null = canvas.closest('[x-data]')
    const component: { getChart: () => ChartRuntime | null } | undefined = root ? (window as Window & { Alpine?: { $data: (element: Element) => { getChart: () => ChartRuntime | null } } }).Alpine?.$data(root) : undefined
    const chart: ChartRuntime | null = component?.getChart() ?? null
    if (!chart) throw new Error('Native Filament chart has not initialized')
    const options: ChartRuntime['options'] = chart.options
    return { type: chart.config.type, data: chart.data.datasets.map((dataset: ChartRuntime['data']['datasets'][number]): Record<string, unknown> => ({ label: dataset.label, data: [...dataset.data], backgroundColor: dataset.backgroundColor, borderColor: dataset.borderColor, pointBackgroundColor: dataset.pointBackgroundColor, pointBorderColor: dataset.pointBorderColor, hoverBackgroundColor: dataset.hoverBackgroundColor, hoverBorderColor: dataset.hoverBorderColor, borderWidth: dataset.borderWidth, tension: dataset.tension, fill: dataset.fill })), background: options.backgroundColor, border: options.borderColor, color: options.color, borderWidth: options.borderWidth, tension: options.tension, pointRadius: options.pointRadius, pointStyle: options.pointStyle, barRadius: options.borderRadius, legendWidth: options.plugins.legend?.labels?.boxWidth, legendRadius: options.plugins.legend?.labels?.borderRadius, tooltipBackground: options.plugins.tooltip?.backgroundColor, tooltipColor: options.plugins.tooltip?.titleColor, tooltipBorder: options.plugins.tooltip?.borderColor, tooltipRadius: options.plugins.tooltip?.cornerRadius, tooltipWidth: options.plugins.tooltip?.borderWidth }
  })
}

export async function readNativeChartLabels(frame: Frame, selector: string): Promise<unknown[]> {
  return frame.locator(selector).first().evaluate((canvas: HTMLCanvasElement): unknown[] => {
    const root: Element | null = canvas.closest('[x-data]')
    const component: { getChart: () => { data: { labels?: unknown[] } } | null } | undefined = root ? (window as Window & { Alpine?: { $data: (element: Element) => { getChart: () => { data: { labels?: unknown[] } } | null } } }).Alpine?.$data(root) : undefined
    const chart: { data: { labels?: unknown[] } } | null = component?.getChart() ?? null
    if (!chart) throw new Error('Native Filament chart has not initialized')
    return [...(chart.data.labels ?? [])]
  })
}

export async function readNativeChartOption(frame: Frame, selector: string, path: readonly string[]): Promise<unknown> {
  return frame.locator(selector).first().evaluate((canvas: HTMLCanvasElement, keys: readonly string[]): unknown => {
    const root: Element | null = canvas.closest('[x-data]')
    const component: { getChart: () => ChartRuntime | null } | undefined = root ? (window as Window & { Alpine?: { $data: (element: Element) => { getChart: () => ChartRuntime | null } } }).Alpine?.$data(root) : undefined
    const chart: ChartRuntime | null = component?.getChart() ?? null
    if (!chart) throw new Error('Native Filament chart has not initialized')
    return keys.reduce((value: unknown, key: string): unknown => typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined, chart.options)
  }, path)
}

export async function readNativeChartRadius(frame: Frame, selector: string, property: string = '--chart-point-radius'): Promise<Record<string, unknown>> {
  return frame.locator(selector).first().evaluate((canvas: HTMLCanvasElement, name: string): Record<string, unknown> => {
    const root: Element | null = canvas.closest('[x-data]')
    const component: Record<string, unknown> | undefined = root ? (window as Window & { Alpine?: { $data: (element: Element) => Record<string, unknown> } }).Alpine?.$data(root) : undefined
    const chart: unknown = typeof component?.getChart === 'function' ? component.getChart() : null
    const options: unknown = typeof chart === 'object' && chart !== null ? Reflect.get(chart, 'options') : null
    const meta: unknown = typeof chart === 'object' && chart !== null && typeof Reflect.get(chart, 'getDatasetMeta') === 'function' ? Reflect.get(chart, 'getDatasetMeta').call(chart, 0) : null
    const points: unknown = typeof meta === 'object' && meta !== null ? Reflect.get(meta, 'data') : null
    return {
      computedRadius: root ? getComputedStyle(root).getPropertyValue('--chart-point-radius').trim() : null,
      computed: root ? getComputedStyle(root).getPropertyValue(name).trim() : null,
      mode: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
      computedTension: root ? getComputedStyle(root).getPropertyValue('--chart-line-tension').trim() : null,
      userPointRadius: component?.userPointRadius,
      userLineTension: component?.userLineTension,
      nativeRadius: typeof options === 'object' && options !== null ? Reflect.get(options, 'pointRadius') : null,
      nativeTension: typeof options === 'object' && options !== null ? Reflect.get(options, 'tension') : null,
      renderedRadius: Array.isArray(points) ? points.map((point: { options?: { radius?: number } }): number | undefined => point.options?.radius) : null,
    }
  }, property)
}
