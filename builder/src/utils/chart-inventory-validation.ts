import type { ChartInventoryEntry, ChartInventoryShape } from '@/models/chart-theme.model'
import type { PreviewChartsEvent } from '@/models/preview-charts-event.model'
import { CHART_LIMITS } from '@/utils/chart-theme-constants'
import { isChartKey, isChartType, isSafeChartLabel, isRecord } from '@/utils/chart-theme-validation'

const SHAPES: readonly ChartInventoryShape[] = ['number', 'scatter', 'bubble', 'mixed', 'unknown']
const eventKeys: readonly string[] = ['charts', 'protocolVersion', 'type']
const chartKeys: readonly string[] = ['key', 'nativeType', 'series', 'type']
const seriesKeys: readonly string[] = ['index', 'label', 'shape']

export function isPreviewChartsEvent(value: unknown): value is PreviewChartsEvent {
  if (!isRecord(value) || value.type !== 'ftb:preview:charts' || value.protocolVersion !== 1 || !Array.isArray(value.charts)) return false
  if (!exactKeys(value, eventKeys) || value.charts.length > CHART_LIMITS.maxCharts) return false
  const keys: Set<string> = new Set<string>()
  return value.charts.every((candidate: unknown): boolean => {
    if (!isRecord(candidate) || !exactKeys(candidate, chartKeys) || !isChartKey(candidate.key) || keys.has(candidate.key)) return false
    if (!isChartType(candidate.type) || !isChartType(candidate.nativeType) || !Array.isArray(candidate.series) || candidate.series.length > CHART_LIMITS.maxSeries) return false
    keys.add(candidate.key)
    const indexes: Set<number> = new Set<number>()
    return candidate.series.every((series: unknown): boolean => {
      if (!isRecord(series) || !exactKeys(series, seriesKeys) || !Number.isInteger(series.index) || (series.index as number) < 0 || (series.index as number) >= CHART_LIMITS.maxSeries || indexes.has(series.index as number)) return false
      if (typeof series.label !== 'string' || (series.label !== '' && !isSafeChartLabel(series.label))) return false
      if (typeof series.shape !== 'string' || !SHAPES.includes(series.shape as ChartInventoryShape)) return false
      indexes.add(series.index as number)
      return true
    })
  })
}

export function validateChartInventory(charts: unknown): readonly ChartInventoryEntry[] | null {
  const event: unknown = { type: 'ftb:preview:charts', protocolVersion: 1, charts }
  return isPreviewChartsEvent(event) ? event.charts : null
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual: string[] = Object.keys(value).sort()
  const expected: string[] = [...keys].sort()
  return actual.length === expected.length && actual.every((key: string, index: number): boolean => key === expected[index])
}
