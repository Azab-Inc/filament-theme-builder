import type { ChartInspectorTarget } from '@/models/chart-inspector-target.model'
import type { ChartInspectorTargetChoice } from '@/models/chart-inspector-target-choice.model'
import type { ChartInspectorTargetGroup } from '@/models/chart-inspector-target-group.model'
import type { ChartInspectorTargetId } from '@/models/chart-inspector-target-id.model'
import { CHART_LIMITS, CHART_SERIES_INDEX_PATTERN } from '@/utils/chart-theme-constants'
import { isChartKey, isRecord, isSafeChartLabel } from '@/utils/chart-theme-validation'

export const CHART_INSPECTOR_TARGET_LIMIT: number = 5 + CHART_LIMITS.maxSeries

const baseTargetIds: readonly ChartInspectorTargetId[] = ['chart.surface', 'chart.axes.x', 'chart.axes.y', 'chart.legend', 'chart.tooltip']
const seriesIdPattern: RegExp = /^chart\.series\.(\d+)$/
const targetKeys: readonly string[] = ['chartKey', 'id', 'label', 'seriesIndex']
const choiceKeys: readonly string[] = ['chartKey', 'id']

type BaseTargetDefinition = { readonly id: ChartInspectorTargetId; readonly label: string }

const baseTargets: readonly BaseTargetDefinition[] = [
  { id: 'chart.surface', label: 'Chart surface (background and border)' },
  { id: 'chart.axes.x', label: 'X axis (grid and text)' },
  { id: 'chart.axes.y', label: 'Y axis (grid and text)' },
  { id: 'chart.legend', label: 'Legend swatches' },
  { id: 'chart.tooltip', label: 'Tooltip (background, text, and border)' },
]

export function isChartInspectorTargetId(value: unknown): value is ChartInspectorTargetId {
  return typeof value === 'string' && (baseTargetIds.includes(value as ChartInspectorTargetId) || parseChartSeriesInspectorIndex(value as ChartInspectorTargetId) !== undefined)
}

export function parseChartSeriesInspectorIndex(id: ChartInspectorTargetId): number | undefined {
  const match: RegExpExecArray | null = seriesIdPattern.exec(id)
  if (!match) return undefined
  const indexText: string = match[1] ?? ''
  if (!CHART_SERIES_INDEX_PATTERN.test(indexText)) return undefined
  const index: number = Number(indexText)
  return index < CHART_LIMITS.maxSeries ? index : undefined
}

export function chartInspectorTargetGroup(id: ChartInspectorTargetId): ChartInspectorTargetGroup {
  if (id === 'chart.surface') return 'surface'
  if (id === 'chart.axes.x' || id === 'chart.axes.y') return 'axes'
  if (id === 'chart.legend') return 'legend'
  if (id === 'chart.tooltip') return 'tooltip'
  return 'series'
}

export function buildChartInspectorTargets(chartKey: string | undefined, series: readonly { readonly index: number; readonly label: string }[]): readonly ChartInspectorTarget[] {
  const key: string | undefined = isChartKey(chartKey) ? chartKey : undefined
  const targets: ChartInspectorTarget[] = baseTargets.map((definition: BaseTargetDefinition): ChartInspectorTarget => ({
    ...definition,
    ...(key === undefined ? {} : { chartKey: key }),
  }))
  if (key === undefined) return targets
  const seriesTargets: ChartInspectorTarget[] = series
    .filter((entry: { readonly index: number; readonly label: string }): boolean => Number.isInteger(entry.index) && entry.index >= 0 && entry.index < CHART_LIMITS.maxSeries && !targets.some((target: ChartInspectorTarget): boolean => target.id === `chart.series.${entry.index}`))
    .sort((left: { readonly index: number }, right: { readonly index: number }): number => left.index - right.index)
    .map((entry: { readonly index: number; readonly label: string }): ChartInspectorTarget => ({
      id: `chart.series.${entry.index}`,
      label: seriesTargetLabel(entry.index, entry.label),
      chartKey: key,
      seriesIndex: entry.index,
    }))
  return [...targets, ...seriesTargets].slice(0, CHART_INSPECTOR_TARGET_LIMIT)
}

export function isChartInspectorTarget(value: unknown): value is ChartInspectorTarget {
  if (!isRecord(value) || Object.keys(value).some((key: string): boolean => !targetKeys.includes(key))) return false
  if (!isChartInspectorTargetId(value.id) || !isSafeChartLabel(value.label)) return false
  if (value.chartKey !== undefined && !isChartKey(value.chartKey)) return false
  if (value.seriesIndex !== undefined && (!Number.isInteger(value.seriesIndex) || (value.seriesIndex as number) < 0 || (value.seriesIndex as number) >= CHART_LIMITS.maxSeries)) return false
  const seriesIndex: number | undefined = parseChartSeriesInspectorIndex(value.id)
  if (seriesIndex === undefined) return value.seriesIndex === undefined
  return value.chartKey !== undefined && value.seriesIndex === seriesIndex
}

export function validateChartInspectorTargets(value: unknown): readonly ChartInspectorTarget[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > CHART_INSPECTOR_TARGET_LIMIT) return null
  const ids: Set<string> = new Set<string>()
  for (const target of value) {
    if (!isChartInspectorTarget(target) || ids.has(target.id)) return null
    ids.add(target.id)
  }
  return value
}

export function resolveChartInspectorTargetChoice(targets: readonly ChartInspectorTarget[], choice: unknown): ChartInspectorTarget | null {
  if (!isRecord(choice) || Object.keys(choice).some((key: string): boolean => !choiceKeys.includes(key))) return null
  if (!isChartInspectorTargetId(choice.id)) return null
  if (choice.chartKey !== undefined && !isChartKey(choice.chartKey)) return null
  const exact: ChartInspectorTarget | undefined = targets.find((target: ChartInspectorTarget): boolean => target.id === choice.id && target.chartKey === choice.chartKey)
  return exact ?? null
}

export function chartInspectorTargetChoice(target: ChartInspectorTarget): ChartInspectorTargetChoice {
  return target.chartKey === undefined ? { id: target.id } : { id: target.id, chartKey: target.chartKey }
}

function seriesTargetLabel(index: number, rawLabel: string): string {
  if (!isSafeChartLabel(rawLabel)) return `Series ${index}`
  const candidate: string = `Series ${index}: ${rawLabel}`
  return isSafeChartLabel(candidate) ? candidate : `Series ${index}`
}
