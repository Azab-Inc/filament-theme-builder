import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  CHART_FIXTURE_CONTRACT,
  CHART_FIXTURE_SCHEMA_VERSION,
  chartFixtureDefinition,
  chartFixtureKeysForPath,
  parseChartFixtureCatalog,
} from '@/utils/chart-fixture-contract'
import { CHART_LIMITS, CHART_RENDERER_TYPES } from '@/utils/chart-theme-constants'
import type { ChartFixtureCatalog } from '@/models/chart-fixture-catalog.model'

const root: string = resolve(process.cwd(), '..')
const raw: unknown = JSON.parse(readFileSync(resolve(root, 'builder/src/registry/filament-chart-fixtures.json'), 'utf8')) as unknown
const catalog: ChartFixtureCatalog = parseChartFixtureCatalog(raw)!

function copyRaw(): Record<string, unknown> {
  return structuredClone(raw) as Record<string, unknown>
}

describe('demo chart fixture contract', (): void => {
  it('accepts the checked-in demo-only fixture catalog with bounded page and chart keys', (): void => {
    expect(catalog).not.toBeNull()
    expect(catalog.contract).toBe(CHART_FIXTURE_CONTRACT)
    expect(catalog.schemaVersion).toBe(CHART_FIXTURE_SCHEMA_VERSION)
    expect(Object.keys(catalog.charts).length).toBeLessThanOrEqual(CHART_LIMITS.maxCharts)
    expect(chartFixtureKeysForPath(catalog, '/demo/admin/chart-fixtures-showcase')).toHaveLength(8)
    expect(chartFixtureKeysForPath(catalog, '/demo/admin')).toEqual(['revenue-orders'])
  })

  it('covers every chart type with single- and multi-series fixtures', (): void => {
    const types: Set<string> = new Set(Object.values(catalog.charts).map((definition: { type: string }): string => definition.type))
    expect(types).toEqual(new Set(CHART_RENDERER_TYPES))
    const seriesCounts: number[] = Object.values(catalog.charts).map((definition: { series: readonly string[] }): number => definition.series.length)
    expect(seriesCounts).toContain(1)
    expect(seriesCounts.some((count: number): boolean => count > 1)).toBe(true)
    const fixtureKeys: readonly string[] = chartFixtureKeysForPath(catalog, '/demo/admin/chart-fixtures-showcase')
    expect(new Set(fixtureKeys.map((key: string): string => chartFixtureDefinition(catalog, key)!.type))).toEqual(new Set(CHART_RENDERER_TYPES))
    expect(chartFixtureDefinition(catalog, 'missing-key')).toBeNull()
  })

  it('rejects unavailable paths and malformed or unbounded fixture catalogs', (): void => {
    expect(chartFixtureKeysForPath(catalog, '/demo/admin/unknown-page')).toEqual([])
    expect(chartFixtureKeysForPath(catalog, '/demo/admin/../outside')).toEqual([])
    expect(chartFixtureKeysForPath(catalog, '/demo/admin/chart-fixtures-showcase/')).toEqual([])
    expect(chartFixtureKeysForPath(null, '/demo/admin')).toEqual([])

    const candidates: unknown[] = []
    for (const mutate of [
      (value: Record<string, unknown>): void => { delete value.contract },
      (value: Record<string, unknown>): void => { value.contract = 'other-contract' },
      (value: Record<string, unknown>): void => { value.schemaVersion = 2 },
      (value: Record<string, unknown>): void => { value.extra = true },
      (value: Record<string, unknown>): void => { value.pages = [] },
      (value: Record<string, unknown>): void => { value.charts = null },
      (value: Record<string, unknown>): void => { (value.pages as Record<string, unknown>)['/outside/app'] = ['revenue-orders'] },
      (value: Record<string, unknown>): void => { (value.pages as Record<string, unknown>)['/demo/admin/../outside'] = ['revenue-orders'] },
      (value: Record<string, unknown>): void => { (value.pages as Record<string, unknown>)['/demo/admin'] = ['Bad Key'] },
      (value: Record<string, unknown>): void => { (value.pages as Record<string, unknown>)['/demo/admin'] = ['revenue-orders', 'revenue-orders'] },
      (value: Record<string, unknown>): void => { (value.pages as Record<string, unknown>)['/demo/admin'] = ['missing-chart'] },
      (value: Record<string, unknown>): void => { (value.pages as Record<string, unknown>)['/demo/admin'] = Array.from({ length: CHART_LIMITS.maxCharts + 1 }, (): string => 'revenue-orders') },
      (value: Record<string, unknown>): void => { ((value.charts as Record<string, Record<string, unknown>>)['revenue-orders']!).type = 'area' },
      (value: Record<string, unknown>): void => { ((value.charts as Record<string, Record<string, unknown>>)['revenue-orders']!).extra = true },
      (value: Record<string, unknown>): void => { ((value.charts as Record<string, Record<string, unknown>>)['revenue-orders']!).label = '<unsafe>' },
      (value: Record<string, unknown>): void => { ((value.charts as Record<string, Record<string, unknown>>)['revenue-orders']!).series = [] },
      (value: Record<string, unknown>): void => { ((value.charts as Record<string, Record<string, unknown>>)['revenue-orders']!).series = ['<unsafe>'] },
    ]) {
      const candidate: Record<string, unknown> = copyRaw()
      mutate(candidate)
      candidates.push(candidate)
    }
    candidates.push(null, [], 'fixtures')
    for (const candidate of candidates) expect(parseChartFixtureCatalog(candidate), JSON.stringify(candidate).slice(0, 140)).toBeNull()
  })

  it('requires unique chart keys within the chart budget', (): void => {
    const candidate: Record<string, unknown> = copyRaw()
    const charts: Record<string, unknown> = candidate.charts as Record<string, unknown>
    for (let index: number = 0; index < 13; index += 1) charts[`extra-${index}`] = { label: `Extra ${index}`, type: 'line', series: ['Series'] }
    expect(parseChartFixtureCatalog(candidate)).toBeNull()
  })
})
