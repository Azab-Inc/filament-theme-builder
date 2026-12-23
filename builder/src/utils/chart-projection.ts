import type { ThemeMode } from '@/models/foundations.model'
import type {
  ChartConfiguration,
  ChartInventoryShape,
  ChartProjection,
  ChartProjectionChart,
  ChartProjectionSeries,
  ChartRendererType,
  ChartSeriesPalette,
  ChartThemeState,
} from '@/models/chart-theme.model'
import { CHART_LIMITS, CHART_SERIES_COLOR_FIELDS } from '@/utils/chart-theme-constants'
import { chartSeriesIndexKey, isChartKey, isChartSeriesIndexKey, isChartType, isRecord, isSafeChartLabel, isChartSeriesColorValue } from '@/utils/chart-theme-validation'

export function deriveChartProjection(charts: ChartThemeState, mode: ThemeMode): ChartProjection {
  const projected: Record<string, ChartProjectionChart> = {}
  for (const [key, config] of Object.entries(charts)) {
    const entry: ChartProjectionChart = {}
    if (config.type !== undefined) entry.type = config.type
    const series: Record<string, ChartProjectionSeries> = {}
    for (const [index, palette] of Object.entries(config.series ?? {})) {
      const resolved: ChartProjectionSeries = resolveProjectedSeries(palette, mode)
      if (Object.keys(resolved).length > 0) series[index] = resolved
    }
    if (Object.keys(series).length > 0) entry.series = series
    if (entry.type !== undefined || entry.series !== undefined) projected[key] = entry
  }
  return { schemaVersion: 1, mode, charts: projected }
}

function resolveProjectedSeries(palette: ChartSeriesPalette, mode: ThemeMode): ChartProjectionSeries {
  const resolved: ChartProjectionSeries = {}
  for (const field of CHART_SERIES_COLOR_FIELDS) {
    const value: string | undefined = mode === 'dark' ? palette.dark?.[field] ?? palette.light?.[field] : palette.light?.[field]
    if (value !== undefined) resolved[field] = value
  }
  if (palette.label !== undefined && Object.keys(resolved).length > 0) resolved.label = palette.label
  return resolved
}

export function chartTypeCompatibility(type: ChartRendererType, shapes: readonly ChartInventoryShape[]): boolean {
  if (shapes.length === 0 || shapes.length > CHART_LIMITS.maxSeries) return false
  if (type === 'scatter') return shapes.every((shape: ChartInventoryShape): boolean => shape === 'scatter' || shape === 'bubble')
  if (type === 'bubble') return shapes.every((shape: ChartInventoryShape): boolean => shape === 'bubble')
  return shapes.every((shape: ChartInventoryShape): boolean => shape === 'number')
}

export function chartTypeCompatibleInventory(type: ChartRendererType, chart: { readonly series: readonly { readonly shape: ChartInventoryShape }[] }): boolean {
  return chartTypeCompatibility(type, chart.series.map((series: { readonly shape: ChartInventoryShape }): ChartInventoryShape => series.shape))
}

/**
 * Mirrors the preview bridge acceptance rules so both trust boundaries reject the
 * same forged or stale renderer projection before applying it.
 */
export function isAcceptedChartProjection(projection: unknown, mode: ThemeMode, charts: ChartThemeState): projection is ChartProjection {
  if (!isRecord(projection) || projection.schemaVersion !== 1 || projection.mode !== mode || !isRecord(projection.charts)) return false
  if (Object.keys(projection).some((key: string): boolean => !['schemaVersion', 'mode', 'charts'].includes(key))) return false
  if (Object.keys(projection.charts).length > CHART_LIMITS.maxCharts) return false
  for (const [key, entry] of Object.entries(projection.charts)) {
    if (!isChartKey(key) || !isRecord(entry) || !validProjectionChart(entry, charts[key])) return false
  }
  return JSON.stringify(projection) === JSON.stringify(deriveChartProjection(charts, mode))
}

function validProjectionChart(value: Record<string, unknown>, config: ChartConfiguration | undefined): boolean {
  if (!config || Object.keys(value).some((key: string): boolean => !['type', 'series'].includes(key))) return false
  if (value.type !== undefined && (!isChartType(value.type) || config.type !== value.type)) return false
  if (value.series === undefined) return value.type !== undefined || config.series === undefined
  if (!isRecord(value.series) || Object.keys(value.series).length > CHART_LIMITS.maxSeries) return false
  if (Object.keys(value.series).some((index: string): boolean => !isChartSeriesIndexKey(index) || !config.series?.[index])) return false
  return Object.entries(value.series).every(([index, series]: [string, unknown]): boolean => validProjectionSeries(series, config.series?.[index]))
}

function validProjectionSeries(value: unknown, palette: ChartSeriesPalette | undefined): boolean {
  if (!palette || !isRecord(value)) return false
  const allowed: string[] = ['label', ...CHART_SERIES_COLOR_FIELDS]
  if (Object.keys(value).some((key: string): boolean => !allowed.includes(key))) return false
  if (value.label !== undefined && (!isSafeChartLabel(value.label) || palette.label !== value.label)) return false
  for (const field of CHART_SERIES_COLOR_FIELDS) {
    if (value[field] !== undefined && (!isChartSeriesColorValue(value[field]) || palette.light?.[field] === undefined && palette.dark?.[field] === undefined)) return false
  }
  return true
}

export function seriesKeyOf(index: number): string {
  return chartSeriesIndexKey(index)
}
