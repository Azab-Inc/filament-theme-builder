import { describe, expect, it } from 'vitest'

import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { createThemeRegistry } from '@/registry/theme-registry'
import { migrateVersionedTheme } from '@/utils/theme-import-migrations'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'
import { validateFoundationState } from '@/utils/foundation-validation'
import { validateImportDocument } from '@/utils/theme-import-validation'
import { exportThemeCss } from '@/utils/theme-css-export'
import { validateChartThemeState } from '@/utils/chart-theme-validation'
import { chartTypeCompatibility, deriveChartProjection } from '@/utils/chart-projection'
import { createThemeState, resetThemeStateTest } from './theme-state-test-helpers'
import type { ChartRendererType, ChartThemeState } from '@/models/chart-theme.model'
import type { ThemeStateCurrent, ThemeStateV10 } from '@/models/theme.model'

const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()

const validCharts: ChartThemeState = {
  'revenue-orders': {
    type: 'line',
    series: {
      '0': {
        label: 'Revenue (cents)',
        light: { background: '#d97706', border: 'rgba(217, 119, 6, 0.5)', pointBackground: '#fbbf24' },
        dark: { background: '#fbbf24' },
      },
      '1': { light: { hoverBackground: '#2563eb' } },
    },
  },
}

describe('chart renderer domain', (): void => {
  resetThemeStateTest()

  it('accepts bounded light/dark series palettes, label guards and all eight types', (): void => {
    for (const type of ['line', 'bar', 'pie', 'doughnut', 'polarArea', 'radar', 'scatter', 'bubble'] as const) {
      expect(validateChartThemeState({ ['chart-' + type.toLowerCase()]: { type } })).toEqual({ valid: true, value: { ['chart-' + type.toLowerCase()]: { type } } })
    }
    expect(validateChartThemeState(validCharts)).toMatchObject({ valid: true })
  })

  it('rejects unknown keys, invalid types, malformed colors, excess series and unsafe labels', (): void => {
    const invalid: unknown[] = [
      [],
      { BadKey: { type: 'line' } },
      { 'valid-key': { type: 'area' } },
      { 'valid-key': { type: 'line', unknown: true } },
      { 'valid-key': { series: { '0': { light: { background: 'red' } } } } },
      { 'valid-key': { series: { '0': { light: { background: 'var(--x)' } } } } },
      { 'valid-key': { series: { '0': { light: { background: 'rgba(999, 0, 0, 1)' } } } } },
      { 'valid-key': { series: { '0': { light: { unknownField: '#123456' } } } } },
      { 'valid-key': { series: { '01': { light: { background: '#123456' } } } } },
      { 'valid-key': { series: { '32': { light: { background: '#123456' } } } } },
      { 'valid-key': { series: { '0': { label: '<script>', light: { background: '#123456' } } } } },
      { 'valid-key': { series: { '0': { label: 'x'.repeat(121), light: { background: '#123456' } } } } },
      { 'valid-key': { series: { '0': {} } } },
      { 'valid-key': {} },
      Object.fromEntries(Array.from({ length: 17 }, (_value: unknown, index: number): [string, { type: string }] => [`chart-${index}`, { type: 'line' }])),
      { 'valid-key': { series: Object.fromEntries(Array.from({ length: 33 }, (_value: unknown, index: number): [string, { light: { background: string } }] => [`${index}`, { light: { background: '#123456' } }])) } },
    ]
    for (const candidate of invalid) expect(validateChartThemeState(candidate).valid, JSON.stringify(candidate).slice(0, 120)).toBe(false)
  })

  it('derives mode-specific renderer projections with dark inheriting explicit light values only', (): void => {
    const light: ReturnType<typeof deriveChartProjection> = deriveChartProjection(validCharts, 'light')
    expect(light).toEqual({
      schemaVersion: 1,
      mode: 'light',
      charts: {
        'revenue-orders': {
          type: 'line',
          series: {
            '0': { label: 'Revenue (cents)', background: '#d97706', border: 'rgba(217, 119, 6, 0.5)', pointBackground: '#fbbf24' },
            '1': { hoverBackground: '#2563eb' },
          },
        },
      },
    })
    const dark: ReturnType<typeof deriveChartProjection> = deriveChartProjection(validCharts, 'dark')
    expect(dark).toEqual({
      schemaVersion: 1,
      mode: 'dark',
      charts: {
        'revenue-orders': {
          type: 'line',
          series: {
            '0': { label: 'Revenue (cents)', background: '#fbbf24', border: 'rgba(217, 119, 6, 0.5)', pointBackground: '#fbbf24' },
            '1': { hoverBackground: '#2563eb' },
          },
        },
      },
    })
    const onlyDark: ChartThemeState = { 'chart-a': { series: { '0': { dark: { border: '#abcdef' } } } } }
    expect(deriveChartProjection(onlyDark, 'light').charts).toEqual({})
    expect(deriveChartProjection(onlyDark, 'dark')).toEqual({
      schemaVersion: 1,
      mode: 'dark',
      charts: { 'chart-a': { series: { '0': { border: '#abcdef' } } } },
    })
  })

  it('validates chart-type compatibility from dataset shapes instead of coercing data', (): void => {
    expect(chartTypeCompatibility('line', ['number', 'number'])).toBe(true)
    expect(chartTypeCompatibility('bar', ['number'])).toBe(true)
    expect(chartTypeCompatibility('pie', ['number', 'number'])).toBe(true)
    expect(chartTypeCompatibility('radar', ['number'])).toBe(true)
    expect(chartTypeCompatibility('pie', ['scatter'])).toBe(false)
    expect(chartTypeCompatibility('scatter', ['scatter'])).toBe(true)
    expect(chartTypeCompatibility('scatter', ['bubble'])).toBe(true)
    expect(chartTypeCompatibility('bubble', ['bubble'])).toBe(true)
    expect(chartTypeCompatibility('bubble', ['scatter'])).toBe(false)
    expect(chartTypeCompatibility('line', [])).toBe(false)
    expect(chartTypeCompatibility('line', ['number', 'mixed'])).toBe(false)
  })

  it('migrates schema 10 to schema 11 with empty charts and round-trips canonical chart data', (): void => {
    const current: ThemeStateCurrent = createDefaultCurrentThemeState()
    expect(current.schemaVersion).toBe(11)
    const { charts: _charts, ...withoutCharts }: ThemeStateCurrent = current
    const v10: ThemeStateV10 = { ...withoutCharts, schemaVersion: 10 }
    const migrated: ReturnType<typeof migrateVersionedTheme> = migrateVersionedTheme(v10, registry)
    expect(migrated).toMatchObject({ ok: true, sourceVersion: 10, migrationPath: [10, 11] })
    if (!migrated.ok) return
    expect(migrated.state.schemaVersion).toBe(11)
    expect(migrated.state.charts).toEqual({})
    expect(validateFoundationState(migrated.state, registry).valid).toBe(true)

    const withCharts: ThemeStateCurrent = { ...current, charts: structuredClone(validCharts) }
    expect(validateFoundationState(withCharts, registry).valid).toBe(true)
    const serialized: ThemeStateCurrent = serializeCanonicalTheme(withCharts)
    expect(serialized.charts).toEqual(validCharts)
    expect(validateImportDocument(serialized)).toEqual({ valid: true, version: 11 })
    expect(validateImportDocument({ ...withoutCharts, schemaVersion: 10, charts: {} })).toMatchObject({ valid: false })
    expect(migrateVersionedTheme({ ...current, charts: undefined } as unknown as ThemeStateCurrent, registry)).toMatchObject({ ok: false })
  })

  it('excludes renderer chart values from vanilla and Tailwind CSS exports', (): void => {
    const base: ThemeStateCurrent = createDefaultCurrentThemeState()
    const withCharts: ThemeStateCurrent = { ...structuredClone(base), charts: structuredClone(validCharts) }
    for (const options of [
      { syntax: 'vanilla', strategy: 'minimal' },
      { syntax: 'vanilla', strategy: 'fully-explicit' },
      { syntax: 'tailwind', strategy: 'minimal' },
      { syntax: 'tailwind', strategy: 'fully-explicit' },
    ] as const) {
      const plain: ReturnType<typeof exportThemeCss> = exportThemeCss(base, options)
      const charted: ReturnType<typeof exportThemeCss> = exportThemeCss(withCharts, options)
      expect(charted).toEqual(plain)
      expect(charted.css).not.toMatch(/d97706|fbbf24|2563eb|revenue-orders|datasets|chart-type/i)
    }
  })
})

describe('chart renderer store actions', (): void => {
  resetThemeStateTest()

  it('keeps light and dark series colors independent with mode scoped reset and history', (): void => {
    const store: ReturnType<typeof createThemeState> = createThemeState()
    const input: { chartKey: string; seriesIndex: number; field: 'background' | 'border'; label: string } = { chartKey: 'revenue-orders', seriesIndex: 0, field: 'background', label: 'Revenue (cents)' }
    store.setChartSeriesColor({ ...input, mode: 'light', value: '#d97706' })
    expect(store.resolveChartSeriesColor('revenue-orders', 0, 'background', 'light')).toBe('#d97706')
    expect(store.resolveChartSeriesColor('revenue-orders', 0, 'background', 'dark')).toBe('#d97706')
    store.setChartSeriesColor({ ...input, mode: 'dark', value: '#fbbf24' })
    expect(store.resolveChartSeriesColor('revenue-orders', 0, 'background', 'light')).toBe('#d97706')
    expect(store.resolveChartSeriesColor('revenue-orders', 0, 'background', 'dark')).toBe('#fbbf24')
    expect(store.theme.charts['revenue-orders']?.series?.['0']).toMatchObject({ label: 'Revenue (cents)' })
    store.resetChartSeriesColor({ chartKey: 'revenue-orders', seriesIndex: 0, field: 'background', mode: 'dark' })
    expect(store.resolveChartSeriesColor('revenue-orders', 0, 'background', 'dark')).toBe('#d97706')
    store.undo()
    expect(store.resolveChartSeriesColor('revenue-orders', 0, 'background', 'dark')).toBe('#fbbf24')
    store.redo()
    expect(store.resolveChartSeriesColor('revenue-orders', 0, 'background', 'dark')).toBe('#d97706')
    store.setChartSeriesColor({ ...input, field: 'border', mode: 'dark', value: '#123456' })
    store.resetChartSeriesColor({ chartKey: 'revenue-orders', seriesIndex: 0, field: 'background', mode: 'light' })
    expect(store.resolveChartSeriesColor('revenue-orders', 0, 'background', 'light')).toBeUndefined()
    expect(store.resolveChartSeriesColor('revenue-orders', 0, 'border', 'dark')).toBe('#123456')
    store.resetChartSeries({ chartKey: 'revenue-orders', seriesIndex: 0, mode: 'dark' })
    store.resetChartSeries({ chartKey: 'revenue-orders', seriesIndex: 0, mode: 'light' })
    expect(store.theme.charts).toEqual({})
  })

  it('sets, resolves and resets chart types without touching series palettes', (): void => {
    const store: ReturnType<typeof createThemeState> = createThemeState()
    store.setChartSeriesColor({ chartKey: 'appearance-line', seriesIndex: 0, field: 'background', mode: 'light', value: '#123456' })
    store.setChartType('appearance-line', 'bar')
    expect(store.resolveChartType('appearance-line')).toBe('bar')
    expect(store.theme.charts['appearance-line']).toMatchObject({ type: 'bar' })
    store.undo()
    expect(store.resolveChartType('appearance-line')).toBeUndefined()
    store.redo()
    expect(store.resolveChartType('appearance-line')).toBe('bar')
    store.resetChartType('appearance-line')
    expect(store.resolveChartType('appearance-line')).toBeUndefined()
    expect(store.theme.charts['appearance-line']?.series?.['0']?.light?.background).toBe('#123456')
  })

  it('rejects invalid chart mutations without changing state', (): void => {
    const store: ReturnType<typeof createThemeState> = createThemeState()
    const before: string = JSON.stringify(store.theme)
    store.setChartType('Bad Key', 'line')
    store.setChartType('appearance-line', 'area' as unknown as ChartRendererType)
    store.setChartSeriesColor({ chartKey: 'appearance-line', seriesIndex: -1, field: 'background', mode: 'light', value: '#123456' })
    store.setChartSeriesColor({ chartKey: 'appearance-line', seriesIndex: 0, field: 'background', mode: 'light', value: 'red' })
    expect(JSON.stringify(store.theme)).toBe(before)
  })
})
