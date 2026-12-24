import { describe, expect, it, vi } from 'vitest'
import { isPreviewChartsEvent } from '@/utils/chart-inventory-validation'
import { chartTypeCompatibility, deriveChartProjection } from '@/utils/chart-projection'
import { validateChartThemeState } from '@/utils/chart-theme-validation'
import type { ChartThemeState } from '@/models/chart-theme.model'
import createPreviewChartRenderer from '../../../demo/resources/js/preview-chart-renderer.mjs'

type TestSupport = {
  Variants: { types: string[]; colorFields: string[]; limits: { maxCharts: number; maxSeries: number; maxLabelLength: number; maxKeyLength: number }; chartKeyPattern: string; seriesIndexPattern: string }
  BridgeRenderer: { isAcceptedProjection: (projection: unknown, mode: 'light' | 'dark', charts: unknown) => boolean; validCharts: (charts: unknown) => boolean; deriveProjection: (charts: ChartThemeState, mode: 'light' | 'dark') => unknown; datasetShape: (data: unknown) => string; typeCompatible: (type: string, datasets: readonly unknown[]) => boolean }
}
const charts: ChartThemeState = {
  'revenue-orders': {
    type: 'pie',
    series: {
      '0': { label: 'Revenue (cents)', light: { background: '#d97706', pointBackground: '#fbbf24' }, dark: { border: 'rgba(37, 99, 235, 0.5)' } },
      '1': { light: { hoverBackground: '#2563eb' } },
    },
  },
}
const variants: TestSupport['Variants'] = {
  types: ['line', 'bar', 'pie', 'doughnut', 'polarArea', 'radar', 'scatter', 'bubble'],
  colorFields: ['background', 'border', 'pointBackground', 'pointBorder', 'hoverBackground', 'hoverBorder'],
  limits: { maxCharts: 16, maxSeries: 32, maxLabelLength: 120, maxKeyLength: 64 },
  chartKeyPattern: '^[a-z][a-z0-9-]{0,63}$',
  seriesIndexPattern: '^(?:0|[1-9]\\d?)$',
}

function bridgeRenderer(): TestSupport['BridgeRenderer'] {
  const documentStub: { querySelectorAll: () => Array<never> } = { querySelectorAll: (): Array<never> => [] }
  const windowStub: { location: { pathname: string }; parent: null; getComputedStyle: () => Record<string, string> } = { location: { pathname: '/demo/admin' }, parent: null, getComputedStyle: (): Record<string, string> => ({ fontFamily: '' }) }
  return createPreviewChartRenderer({ document: documentStub as unknown as Document, window: windowStub as unknown as Window, fixtures: { contract: 'ftb-demo-chart-fixtures@1', schemaVersion: 1, pages: {}, charts: { 'revenue-orders': { label: 'Revenue', type: 'line', series: ['Native series'] } } }, variants, notify: vi.fn(), warn: vi.fn() }) as {
    isAcceptedProjection: (projection: unknown, mode: 'light' | 'dark', charts: unknown) => boolean
    validCharts: (charts: unknown) => boolean
    deriveProjection: (charts: ChartThemeState, mode: 'light' | 'dark') => unknown
    datasetShape: (data: unknown) => string
    typeCompatible: (type: string, datasets: readonly unknown[]) => boolean
  }
}

function invalidFixturesRenderer(): { sync: () => void; targetsFor: (node: unknown) => unknown[] } {
  const documentStub: { querySelectorAll: () => Array<never> } = { querySelectorAll: (): Array<never> => [] }
  const windowStub: { location: { pathname: string }; parent: null; getComputedStyle: () => Record<string, string> } = { location: { pathname: '/demo/admin' }, parent: null, getComputedStyle: (): Record<string, string> => ({ fontFamily: '' }) }
  return createPreviewChartRenderer({ document: documentStub as unknown as Document, window: windowStub as unknown as Window, fixtures: { contract: 'other', schemaVersion: 1, pages: { '/demo/admin': ['revenue-orders'] }, charts: { 'revenue-orders': { label: 'Revenue', type: 'line', series: ['Native series'] } } } as unknown as Parameters<typeof createPreviewChartRenderer>[0]['fixtures'], variants, notify: vi.fn(), warn: vi.fn() }) as unknown as { sync: () => void; targetsFor: (node: unknown) => unknown[] }
}

describe('chart renderer protocol parity', (): void => {
  it('validates preview chart inventory messages with bounded allowlisted shapes', (): void => {
    const valid: { type: string; protocolVersion: number; charts: Array<{ key: string; type: string; nativeType: string; series: Array<{ index: number; label: string; shape: string }> }> } = { type: 'ftb:preview:charts', protocolVersion: 1, charts: [{ key: 'revenue-orders', type: 'line', nativeType: 'line', series: [{ index: 0, label: 'Revenue (cents)', shape: 'number' }] }] }
    expect(isPreviewChartsEvent(valid)).toBe(true)
    for (const candidate of [
      { ...valid, extra: true },
      { ...valid, charts: [{ ...valid.charts[0], key: 'Bad Key' }] },
      { ...valid, charts: [{ ...valid.charts[0], type: 'area' }] },
      { ...valid, charts: [{ ...valid.charts[0], series: [{ index: 0, label: '<bad>', shape: 'number' }] }] },
      { ...valid, charts: [{ ...valid.charts[0], series: [{ index: 0, label: 'x', shape: 'cube' }] }] },
      { ...valid, charts: [{ ...valid.charts[0], series: [{ index: 0, label: 'x', shape: 'number' }, { index: 0, label: 'y', shape: 'number' }] }] },
    ]) expect(isPreviewChartsEvent(candidate)).toBe(false)
  })

  it('mirrors canonical chart validation, shape compatibility and projection ordering across the bridge boundary', (): void => {
    const bridge: TestSupport['BridgeRenderer'] = bridgeRenderer()
    expect(bridge.validCharts(charts)).toBe(true)
    expect(bridge.validCharts({ BadKey: { type: 'line' } })).toBe(false)
    expect(bridge.validCharts({ ok: { series: { '0': { light: { background: 'red' } } } } })).toBe(false)
    expect(validateChartThemeState(charts).valid).toBe(true)
    for (const mode of ['light', 'dark'] as const) {
      const expected: ReturnType<typeof deriveChartProjection> = deriveChartProjection(charts, mode)
      expect(bridge.deriveProjection(charts, mode)).toEqual(expected)
      expect(JSON.stringify(bridge.deriveProjection(charts, mode))).toBe(JSON.stringify(expected))
      expect(bridge.isAcceptedProjection(expected, mode, charts)).toBe(true)
      expect(bridge.isAcceptedProjection({ ...expected, mode: mode === 'light' ? 'dark' : 'light' }, mode, charts)).toBe(false)
      expect(bridge.isAcceptedProjection({ ...expected, extra: true }, mode, charts)).toBe(false)
    }
    const expected: ReturnType<typeof deriveChartProjection> = deriveChartProjection(charts, 'light')
    expect(bridge.isAcceptedProjection({ ...expected, charts: { 'revenue-orders': { type: 'line' } } }, 'light', charts)).toBe(false)
    expect(bridge.isAcceptedProjection({ ...expected, charts: { 'revenue-orders': { type: 'pie', series: { '0': { background: '#000000' } } } } }, 'light', charts)).toBe(false)

    expect(bridge.datasetShape([1, 2, 3])).toBe('number')
    expect(bridge.datasetShape([{ x: 1, y: 2 }])).toBe('scatter')
    expect(bridge.datasetShape([{ x: 1, y: 2, r: 3 }])).toBe('bubble')
    expect(bridge.datasetShape([1, { x: 1, y: 2 }])).toBe('mixed')
    for (const [type, shapes] of [
      ['line', ['number', 'number']],
      ['scatter', ['scatter']],
      ['scatter', ['bubble']],
      ['bubble', ['scatter']],
      ['pie', ['number']],
    ] as const) {
      expect(bridge.typeCompatible(type, shapes.map((shape: 'number' | 'scatter' | 'bubble'): { data: Array<number | { x: number; y: number; r?: number }> } => {
        const data: Array<number | { x: number; y: number; r?: number }> = shape === 'number' ? [1, 2] : shape === 'bubble' ? [{ x: 1, y: 2, r: 3 }] : [{ x: 1, y: 2 }]
        return { data }
      }))).toBe(chartTypeCompatibility(type, [...shapes]))
    }
  })

  it('fails closed for invalid demo fixture contracts and exposes only generic chart targets', (): void => {
    const renderer: { sync: () => void; targetsFor: (node: unknown) => unknown[] } = invalidFixturesRenderer()
    renderer.sync()
    expect(renderer.targetsFor({})).toEqual([
      { id: 'chart.surface', label: 'Chart surface (background and border)' },
      { id: 'chart.axes.x', label: 'X axis (grid and text)' },
      { id: 'chart.axes.y', label: 'Y axis (grid and text)' },
      { id: 'chart.legend', label: 'Legend swatches' },
      { id: 'chart.tooltip', label: 'Tooltip (background, text, and border)' },
    ])
  })
})
