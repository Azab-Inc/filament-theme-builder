import type { ChartFixtureCatalog } from '@/models/chart-fixture-catalog.model'
import type { ChartFixtureDefinition } from '@/models/chart-fixture-definition.model'
import { CHART_LIMITS } from '@/utils/chart-theme-constants'
import { isChartKey, isChartType, isRecord, isSafeChartLabel } from '@/utils/chart-theme-validation'

export const CHART_FIXTURE_CONTRACT: 'ftb-demo-chart-fixtures@1' = 'ftb-demo-chart-fixtures@1'
export const CHART_FIXTURE_SCHEMA_VERSION: 1 = 1
export const CHART_FIXTURE_PATH_PATTERN: RegExp = /^\/demo\/admin(?:\/[a-z0-9-]+)*$/

const catalogKeys: readonly string[] = ['charts', 'contract', 'pages', 'schemaVersion']
const definitionKeys: readonly string[] = ['label', 'series', 'type']

export function parseChartFixtureCatalog(value: unknown): ChartFixtureCatalog | null {
  if (!isRecord(value) || !hasExactKeys(value, catalogKeys)) return null
  if (value.contract !== CHART_FIXTURE_CONTRACT || value.schemaVersion !== CHART_FIXTURE_SCHEMA_VERSION) return null
  if (!isRecord(value.pages) || !isRecord(value.charts)) return null

  const chartKeys: string[] = Object.keys(value.charts)
  if (chartKeys.length === 0 || chartKeys.length > CHART_LIMITS.maxCharts) return null
  const charts: Record<string, ChartFixtureDefinition> = {}
  for (const key of chartKeys) {
    const definition: ChartFixtureDefinition | null = parseDefinition(key, value.charts[key])
    if (!definition) return null
    charts[key] = definition
  }

  const pages: Record<string, readonly string[]> = {}
  for (const [path, keys] of Object.entries(value.pages)) {
    if (!CHART_FIXTURE_PATH_PATTERN.test(path) || !Array.isArray(keys)) return null
    if (keys.length === 0 || keys.length > CHART_LIMITS.maxCharts) return null
    if (keys.some((key: unknown): boolean => !isChartKey(key) || !charts[key])) return null
    if (new Set(keys).size !== keys.length) return null
    pages[path] = [...keys] as readonly string[]
  }

  return { contract: CHART_FIXTURE_CONTRACT, schemaVersion: CHART_FIXTURE_SCHEMA_VERSION, pages, charts }
}

export function chartFixtureKeysForPath(catalog: ChartFixtureCatalog | null, pathname: unknown): readonly string[] {
  if (!catalog || typeof pathname !== 'string' || !CHART_FIXTURE_PATH_PATTERN.test(pathname)) return []
  const keys: readonly string[] | undefined = catalog.pages[pathname]
  if (!Array.isArray(keys) || keys.length === 0 || keys.length > CHART_LIMITS.maxCharts) return []
  return keys.every((key: unknown): boolean => isChartKey(key) && Boolean(catalog.charts[key])) ? keys : []
}

export function chartFixtureDefinition(catalog: ChartFixtureCatalog | null, key: unknown): ChartFixtureDefinition | null {
  if (!catalog || !isChartKey(key)) return null
  return catalog.charts[key] ?? null
}

function parseDefinition(key: string, value: unknown): ChartFixtureDefinition | null {
  if (!isChartKey(key) || !isRecord(value) || !hasExactKeys(value, definitionKeys)) return null
  if (!isSafeChartLabel(value.label) || !isChartType(value.type) || !Array.isArray(value.series)) return null
  const series: string[] = value.series
  if (series.length === 0 || series.length > CHART_LIMITS.maxSeries || series.some((label: unknown): boolean => !isSafeChartLabel(label))) return null
  return { label: value.label, type: value.type, series: [...series] }
}

function hasExactKeys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  const actual: string[] = Object.keys(value).sort()
  return actual.length === expected.length && actual.every((key: string, index: number): boolean => key === expected[index])
}
