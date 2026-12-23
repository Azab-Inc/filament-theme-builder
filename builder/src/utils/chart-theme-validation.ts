import type { ThemeMode } from '@/models/foundations.model'
import type {
  ChartConfiguration,
  ChartRendererType,
  ChartSeriesColorField,
  ChartSeriesColors,
  ChartSeriesPalette,
  ChartThemeState,
} from '@/models/chart-theme.model'
import {
  CHART_KEY_PATTERN,
  CHART_LIMITS,
  CHART_RENDERER_TYPES,
  CHART_SERIES_COLOR_FIELDS,
  CHART_SERIES_INDEX_PATTERN,
} from '@/utils/chart-theme-constants'

export type ChartThemeValidationResult = { valid: true; value: ChartThemeState } | { valid: false; error: string }

const COLOR_VALUE_PATTERN: RegExp = /^(?:#[\da-f]{6}(?:[\da-f]{2})?|rgba\(\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:0|1|0?\.\d+|1\.0+)\s*\))$/i
const LABEL_INVALID_PATTERN: RegExp = /[<>\u0000-\u001f\u007f]/
const chartConfigKeys: readonly string[] = ['type', 'series']
const seriesKeys: readonly string[] = ['label', 'light', 'dark']

export function isChartType(value: unknown): value is ChartRendererType {
  return typeof value === 'string' && (CHART_RENDERER_TYPES as readonly string[]).includes(value)
}

export function isChartColorField(value: unknown): value is ChartSeriesColorField {
  return typeof value === 'string' && (CHART_SERIES_COLOR_FIELDS as readonly string[]).includes(value)
}

export function isChartKey(value: unknown): value is string {
  return typeof value === 'string' && CHART_KEY_PATTERN.test(value) && value.length <= CHART_LIMITS.maxKeyLength
}

export function isChartSeriesIndexKey(value: unknown): boolean {
  return typeof value === 'string' && CHART_SERIES_INDEX_PATTERN.test(value) && Number(value) < CHART_LIMITS.maxSeries
}

export function isChartSeriesColorValue(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 64 && COLOR_VALUE_PATTERN.test(value)
}

export function chartSeriesIndexKey(index: number): string {
  return String(index)
}

export function isSafeChartLabel(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= CHART_LIMITS.maxLabelLength && value.trim() === value && !LABEL_INVALID_PATTERN.test(value)
}

export function validateChartThemeState(value: unknown): ChartThemeValidationResult {
  if (!isRecord(value)) return { valid: false, error: 'Chart configuration must be an object' }
  const keys: string[] = Object.keys(value)
  if (keys.length > CHART_LIMITS.maxCharts) return { valid: false, error: 'Too many chart configurations' }
  const charts: ChartThemeState = {}
  for (const key of keys) {
    if (!isChartKey(key)) return { valid: false, error: `Invalid chart key: ${key}` }
    const chart: { valid: true; value: ChartConfiguration } | { valid: false; error: string } = validateChartConfiguration(key, value[key])
    if (!chart.valid) return { valid: false, error: chart.error }
    charts[key] = chart.value
  }
  return { valid: true, value: charts }
}

function validateChartConfiguration(key: string, value: unknown): { valid: true; value: ChartConfiguration } | { valid: false; error: string } {
  if (!isRecord(value)) return { valid: false, error: `Chart configuration for ${key} must be an object` }
  if (Object.keys(value).some((entry: string): boolean => !chartConfigKeys.includes(entry))) return { valid: false, error: `Unknown chart configuration key for ${key}` }
  const config: ChartConfiguration = {}
  if (value.type !== undefined) {
    if (!isChartType(value.type)) return { valid: false, error: `Invalid chart type for ${key}` }
    config.type = value.type
  }
  if (value.series !== undefined) {
    const series: { valid: true; value: Record<string, ChartSeriesPalette> } | { valid: false; error: string } = validateChartSeries(key, value.series)
    if (!series.valid) return series
    config.series = series.value
  }
  if (config.type === undefined && (!config.series || Object.keys(config.series).length === 0)) return { valid: false, error: `Empty chart configuration for ${key}` }
  return { valid: true, value: config }
}

function validateChartSeries(key: string, value: unknown): { valid: true; value: Record<string, ChartSeriesPalette> } | { valid: false; error: string } {
  if (!isRecord(value)) return { valid: false, error: `Chart series for ${key} must be an object` }
  const entries: string[] = Object.keys(value)
  if (entries.length === 0 || entries.length > CHART_LIMITS.maxSeries) return { valid: false, error: `Invalid series count for ${key}` }
  const series: Record<string, ChartSeriesPalette> = {}
  for (const index of entries) {
    if (!isChartSeriesIndexKey(index)) return { valid: false, error: `Invalid series index for ${key}: ${index}` }
    const palette: { valid: true; value: ChartSeriesPalette } | { valid: false; error: string } = validateChartSeriesPalette(key, index, value[index])
    if (!palette.valid) return palette
    series[index] = palette.value
  }
  return { valid: true, value: series }
}

function validateChartSeriesPalette(key: string, index: string, value: unknown): { valid: true; value: ChartSeriesPalette } | { valid: false; error: string } {
  if (!isRecord(value)) return { valid: false, error: `Series palette ${key}.${index} must be an object` }
  if (Object.keys(value).some((entry: string): boolean => !seriesKeys.includes(entry))) return { valid: false, error: `Unknown series palette key for ${key}.${index}` }
  const palette: ChartSeriesPalette = {}
  if (value.label !== undefined) {
    if (!isSafeChartLabel(value.label)) return { valid: false, error: `Invalid series label guard for ${key}.${index}` }
    palette.label = value.label
  }
  for (const mode of ['light', 'dark'] as const) {
    if (value[mode] === undefined) continue
    const colors: { valid: true; value: ChartSeriesColors } | { valid: false; error: string } = validateChartSeriesColors(key, index, mode, value[mode])
    if (!colors.valid) return colors
    palette[mode] = colors.value
  }
  if (!palette.light && !palette.dark) return { valid: false, error: `Series palette ${key}.${index} has no colors` }
  return { valid: true, value: palette }
}

function validateChartSeriesColors(key: string, index: string, mode: ThemeMode, value: unknown): { valid: true; value: ChartSeriesColors } | { valid: false; error: string } {
  if (!isRecord(value)) return { valid: false, error: `Series ${mode} palette for ${key}.${index} must be an object` }
  const entries: string[] = Object.keys(value)
  if (entries.length === 0) return { valid: false, error: `Series ${mode} palette for ${key}.${index} is empty` }
  const colors: ChartSeriesColors = {}
  for (const field of entries) {
    if (!isChartColorField(field)) return { valid: false, error: `Unknown series color field for ${key}.${index}` }
    if (!isChartSeriesColorValue(value[field])) return { valid: false, error: `Invalid series color value for ${key}.${index}.${field}` }
    colors[field] = value[field] as string
  }
  return { valid: true, value: colors }
}

export function resolveChartSeriesColor(charts: ChartThemeState, key: string, index: number, field: ChartSeriesColorField, mode: ThemeMode): string | undefined {
  const palette: ChartSeriesPalette | undefined = charts[key]?.series?.[chartSeriesIndexKey(index)]
  if (!palette) return undefined
  return mode === 'dark' ? palette.dark?.[field] ?? palette.light?.[field] : palette.light?.[field]
}

export function chartColorFieldApplies(type: ChartRendererType | undefined, field: ChartSeriesColorField): boolean {
  if (field !== 'pointBackground' && field !== 'pointBorder') return true
  return type !== undefined && ['line', 'radar', 'scatter', 'bubble'].includes(type)
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
