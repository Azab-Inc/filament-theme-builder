import type { ThemeMode } from '@/models/foundations.model'
import type {
  ChartConfiguration,
  ChartRendererType,
  ChartSeriesColors,
  ChartSeriesPalette,
  ChartThemeState,
} from '@/models/chart-theme.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ChartSeriesColorInput, ChartSeriesModeResetInput, ChartSeriesResetInput } from '@/models/theme-chart-actions.model'
import { CHART_LIMITS } from '@/utils/chart-theme-constants'
import { cloneTheme } from '@/utils/theme-store-helpers'
import {
  chartSeriesIndexKey,
  isChartKey,
  isChartColorField,
  isChartSeriesColorValue,
  isChartType,
  isSafeChartLabel,
} from '@/utils/chart-theme-validation'

export function applyChartTypeMutation(state: ThemeStateCurrent, chartKey: string, type: ChartRendererType): ThemeStateCurrent | null {
  if (!isChartKey(chartKey) || !isChartType(type)) return null
  const next: ThemeStateCurrent = cloneTheme(state)
  next.charts[chartKey] = { ...(next.charts[chartKey] ?? {}), type }
  return chartsChanged(state, next) ? next : null
}

export function clearChartTypeMutation(state: ThemeStateCurrent, chartKey: string): ThemeStateCurrent | null {
  if (!isChartKey(chartKey) || !state.charts[chartKey]?.type) return null
  const next: ThemeStateCurrent = cloneTheme(state)
  const configuration: ChartConfiguration = { ...next.charts[chartKey]! }
  delete configuration.type
  cleanupChart(next.charts, chartKey, configuration)
  return chartsChanged(state, next) ? next : null
}

export function applyChartSeriesColorMutation(state: ThemeStateCurrent, input: ChartSeriesColorInput): ThemeStateCurrent | null {
  const { chartKey, seriesIndex, field, mode, value, label }: ChartSeriesColorInput = input
  const index: string = chartSeriesIndexKey(seriesIndex)
  if (!isChartKey(chartKey) || !Number.isInteger(seriesIndex) || seriesIndex < 0 || seriesIndex >= CHART_LIMITS.maxSeries || !isChartColorField(field) || !isChartSeriesColorValue(value)) return null
  if (mode !== 'light' && mode !== 'dark') return null
  if (label !== undefined && !isSafeChartLabel(label)) return null
  const next: ThemeStateCurrent = cloneTheme(state)
  const configuration: ChartConfiguration = next.charts[chartKey] ?? {}
  const series: Record<string, ChartSeriesPalette> = { ...(configuration.series ?? {}) }
  const palette: ChartSeriesPalette = { ...(series[index] ?? {}) }
  if (label !== undefined) palette.label = label
  palette[mode as ThemeMode] = { ...(palette[mode as ThemeMode] ?? {}), [field]: value }
  series[index] = palette
  next.charts[chartKey] = { ...configuration, series }
  return chartsChanged(state, next) ? next : null
}

export function clearChartSeriesColorMutation(state: ThemeStateCurrent, input: ChartSeriesResetInput): ThemeStateCurrent | null {
  if (!isChartKey(input.chartKey) || input.mode !== 'light' && input.mode !== 'dark') return null
  const index: string = chartSeriesIndexKey(input.seriesIndex)
  const palette: ChartSeriesPalette | undefined = state.charts[input.chartKey]?.series?.[index]
  if (!palette?.[input.mode]?.[input.field]) return null
  const next: ThemeStateCurrent = cloneTheme(state)
  mutatePalette(next.charts, input.chartKey, index, input.mode as ThemeMode, (colors: ChartSeriesColors): ChartSeriesColors => {
    const updated: ChartSeriesColors = { ...colors }
    delete updated[input.field]
    return updated
  })
  return chartsChanged(state, next) ? next : null
}

export function clearChartSeriesMutation(state: ThemeStateCurrent, input: ChartSeriesModeResetInput): ThemeStateCurrent | null {
  if (!isChartKey(input.chartKey) || input.mode !== 'light' && input.mode !== 'dark') return null
  const index: string = chartSeriesIndexKey(input.seriesIndex)
  const palette: ChartSeriesPalette | undefined = state.charts[input.chartKey]?.series?.[index]
  if (!palette?.[input.mode] || Object.keys(palette[input.mode] ?? {}).length === 0) return null
  const next: ThemeStateCurrent = cloneTheme(state)
  mutatePalette(next.charts, input.chartKey, index, input.mode as ThemeMode, (): ChartSeriesColors => ({}))
  return chartsChanged(state, next) ? next : null
}

function chartsChanged(previous: ThemeStateCurrent, next: ThemeStateCurrent): boolean {
  return JSON.stringify(previous.charts) !== JSON.stringify(next.charts)
}

function mutatePalette(
  charts: ChartThemeState,
  chartKey: string,
  index: string,
  mode: ThemeMode,
  transform: (colors: ChartSeriesColors) => ChartSeriesColors,
): void {
  const configuration: ChartConfiguration | undefined = charts[chartKey]
  const palette: ChartSeriesPalette | undefined = configuration?.series?.[index]
  if (!configuration || !palette) return
  const colors: ChartSeriesColors = transform(palette[mode] ?? {})
  const nextPalette: ChartSeriesPalette = { ...palette }
  if (Object.keys(colors).length > 0) nextPalette[mode] = colors
  else delete nextPalette[mode]
  const series: Record<string, ChartSeriesPalette> = { ...(configuration.series ?? {}) }
  if (nextPalette.light || nextPalette.dark) series[index] = nextPalette
  else delete series[index]
  cleanupChart(charts, chartKey, { ...configuration, series })
}

function cleanupChart(charts: ChartThemeState, chartKey: string, configuration: ChartConfiguration): void {
  const series: Record<string, ChartSeriesPalette> | undefined = configuration.series && Object.keys(configuration.series).length > 0 ? configuration.series : undefined
  const next: ChartConfiguration = { ...(configuration.type === undefined ? {} : { type: configuration.type }), ...(series === undefined ? {} : { series }) }
  if (next.type === undefined && next.series === undefined) delete charts[chartKey]
  else charts[chartKey] = next
}
