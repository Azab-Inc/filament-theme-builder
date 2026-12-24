import { beforeEach, describe, expect, it, vi } from 'vitest'
import { exportChartModeSyncJs } from '@/utils/chart-mode-sync-export'
import type { ChartThemeState } from '@/models/chart-theme.model'
import type { MockDataset } from './support/chart-export-mock-dataset.model'
import type { MockChart } from './support/chart-export-mock-chart.model'
import type { ChartWindow } from './support/chart-export-test-window.model'

const chartState: ChartThemeState = {
  'revenue-orders': {
    type: 'line',
    series: {
      '0': { label: 'Revenue (cents)', light: { background: '#d97706', border: '#b45309' }, dark: { background: '#fbbf24', border: '#fcd34d' } },
      '1': { light: { border: '#2563eb' }, dark: { border: '#60a5fa' } },
      '2': { dark: { background: '#123456' } },
    },
  },
}

function setupChart(datasets: MockDataset[]): MockChart {
  document.body.innerHTML = '<div class="fi-wi-chart"><div x-data="chart({})"><canvas id="chart-1"></canvas></div></div>'
  const chart: MockChart = { data: { datasets }, update: vi.fn() }
  ;(window as ChartWindow).Alpine = { $data: (root: Element): { getChart: () => MockChart | null } => ({ getChart: (): MockChart | null => root.querySelector('canvas')?.id === 'chart-1' ? chart : null }) }
  return chart
}

async function flush(): Promise<void> {
  await Promise.resolve()
  await new Promise((resolve: (value: void) => void): void => { setTimeout(resolve, 0) })
  await Promise.resolve()
}

describe('chart mode-sync script export', (): void => {
  beforeEach((): void => {
    document.documentElement.classList.remove('dark')
    delete (window as ChartWindow).__filamentThemeBuilderChartModeSync
    delete (window as ChartWindow).Alpine
    delete (window as ChartWindow).Livewire
    vi.restoreAllMocks()
  })

  it('is generated without dependencies, applies dark colors from html.dark, restores light values, and stays idempotent', async (): Promise<void> => {
    const script: string = exportChartModeSyncJs(chartState)
    expect(script).not.toMatch(/\bimport\s|\brequire\s*\(|fetch\(|XMLHttpRequest|https?:\/\/|cdn\./i)
    expect(script).toContain('"schemaVersion":1')
    expect(script).toContain('__filamentThemeBuilderChartModeSync')

    const dataset0: MockDataset = { label: 'Revenue (cents)', ftbThemeChart: 'revenue-orders', ftbThemeSeries: 0, backgroundColor: '#000000', borderColor: '#000000' }
    const dataset1: MockDataset = { label: 'Orders', ftbThemeChart: 'revenue-orders', ftbThemeSeries: 1, borderColor: '#000000' }
    const dataset2: MockDataset = { label: 'Dark only', ftbThemeChart: 'revenue-orders', ftbThemeSeries: 2, backgroundColor: '#abcdef' }
    const untouched: MockDataset = { label: 'Untouched', backgroundColor: '#fedcba', borderColor: '#012345' }
    const chart: MockChart = setupChart([dataset0, dataset1, dataset2, untouched])
    const hooks: string[] = []
    ;(window as ChartWindow).Livewire = { hook: (name: string): void => { hooks.push(name) } }
    contentWindowEval(script)
    await flush()
    expect((window as ChartWindow).__filamentThemeBuilderChartModeSync?.installed).toBe(true)
    expect(dataset0.backgroundColor).toBe('#d97706')
    expect(dataset0.borderColor).toBe('#b45309')
    expect(dataset1.borderColor).toBe('#2563eb')
    expect(dataset2.backgroundColor).toBe('#abcdef')
    expect(untouched).toEqual({ label: 'Untouched', backgroundColor: '#fedcba', borderColor: '#012345' })
    expect(chart.update).toHaveBeenCalledTimes(1)
    expect(hooks).toEqual(['commit'])

    contentWindowEval(script)
    await flush()
    expect(hooks).toEqual(['commit'])
    expect(chart.update).toHaveBeenCalledTimes(1)

    document.documentElement.classList.add('dark')
    await flush()
    expect(dataset0.backgroundColor).toBe('#fbbf24')
    expect(dataset0.borderColor).toBe('#fcd34d')
    expect(dataset1.borderColor).toBe('#60a5fa')
    expect(dataset2.backgroundColor).toBe('#123456')
    expect(chart.update).toHaveBeenCalledTimes(2)

    document.documentElement.classList.remove('dark')
    await flush()
    expect(dataset0.backgroundColor).toBe('#d97706')
    expect(dataset0.borderColor).toBe('#b45309')
    expect(dataset1.borderColor).toBe('#2563eb')
    expect(dataset2.backgroundColor).toBe('#abcdef')
    expect(chart.update).toHaveBeenCalledTimes(3)
  })

  it('skips label mismatches, unconfigured markers and unmarked datasets with a warning instead of wrong colors', async (): Promise<void> => {
    vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
    const script: string = exportChartModeSyncJs(chartState)
    const renamed: MockDataset = { label: 'Renamed', ftbThemeChart: 'revenue-orders', ftbThemeSeries: 0, backgroundColor: '#000000' }
    const missingSeries: MockDataset = { label: 'Orders', ftbThemeChart: 'revenue-orders', ftbThemeSeries: 9, backgroundColor: '#000000' }
    const unconfigured: MockDataset = { label: 'Revenue (cents)', ftbThemeChart: 'other-chart', ftbThemeSeries: 0, backgroundColor: '#000000' }
    const unmarked: MockDataset = { label: 'Revenue (cents)', backgroundColor: '#000000' }
    const chart: MockChart = setupChart([renamed, missingSeries, unconfigured, unmarked])
    contentWindowEval(script)
    await flush()
    expect(renamed.backgroundColor).toBe('#000000')
    expect(missingSeries.backgroundColor).toBe('#000000')
    expect(unconfigured.backgroundColor).toBe('#000000')
    expect(unmarked.backgroundColor).toBe('#000000')
    expect(chart.update).not.toHaveBeenCalled()
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('label mismatch'))
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('missing from the generated config'))
  })

  it('restores light values when a later duplicate load has stale or invalid config', async (): Promise<void> => {
    vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
    const validScript: string = exportChartModeSyncJs(chartState)
    const staleScript: string = validScript.replace('"schemaVersion":1', '"schemaVersion":2')
    const dataset: MockDataset = { label: 'Revenue (cents)', ftbThemeChart: 'revenue-orders', ftbThemeSeries: 0, backgroundColor: '#d97706', borderColor: '#b45309' }
    const darkOnly: MockDataset = { label: 'Dark only', ftbThemeChart: 'revenue-orders', ftbThemeSeries: 2, backgroundColor: '#abcdef' }
    const chart: MockChart = setupChart([dataset, darkOnly])
    contentWindowEval(validScript)
    await flush()
    document.documentElement.classList.add('dark')
    await flush()
    expect(dataset.backgroundColor).toBe('#fbbf24')
    expect(darkOnly.backgroundColor).toBe('#123456')
    const updatesBefore: number = chart.update.mock.calls.length
    contentWindowEval(staleScript)
    await flush()
    expect(dataset.backgroundColor).toBe('#d97706')
    expect(dataset.borderColor).toBe('#b45309')
    expect(darkOnly.backgroundColor).toBe('#abcdef')
    expect(chart.update.mock.calls.length).toBe(updatesBefore + 1)
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('invalid or stale'))
  })

  it('reports stale or invalid config and leaves native colors unchanged', async (): Promise<void> => {
    vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
    const script: string = exportChartModeSyncJs(chartState).replace('"schemaVersion":1', '"schemaVersion":2')
    expect(script).not.toContain('"schemaVersion":1')
    const dataset: MockDataset = { label: 'Revenue (cents)', ftbThemeChart: 'revenue-orders', ftbThemeSeries: 0, backgroundColor: '#000000' }
    const chart: MockChart = setupChart([dataset])
    contentWindowEval(script)
    await flush()
    expect(dataset.backgroundColor).toBe('#000000')
    expect(chart.update).not.toHaveBeenCalled()
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('invalid or stale'))
    expect((window as ChartWindow).__filamentThemeBuilderChartModeSync?.update({ schemaVersion: 2, charts: {} })).toBe(false)
  })
})

function contentWindowEval(script: string): void {
  window.eval(script)
}
