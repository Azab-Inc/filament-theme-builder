import type { ChartConfiguration, ChartSeriesColors, ChartSeriesPalette, ChartThemeState } from '@/models/chart-theme.model'
import { CHART_SERIES_COLOR_FIELDS } from '@/utils/chart-theme-constants'
import { validateChartThemeState } from '@/utils/chart-theme-validation'

export function normalizeChartExportCharts(charts: Readonly<ChartThemeState>): ChartThemeState {
  const validation: ReturnType<typeof validateChartThemeState> = validateChartThemeState(charts)
  if (!validation.valid) throw new Error(`Invalid chart configuration: ${validation.error}`)
  const normalized: ChartThemeState = {}
  for (const key of Object.keys(validation.value).sort()) {
    const source: ChartConfiguration = validation.value[key]!
    const target: ChartConfiguration = {}
    if (source.type !== undefined) target.type = source.type
    if (source.series !== undefined) {
      const series: Record<string, ChartSeriesPalette> = {}
      for (const index of Object.keys(source.series).map(Number).sort((left: number, right: number): number => left - right)) {
        const palette: ChartSeriesPalette = source.series[String(index)]!
        const next: ChartSeriesPalette = {}
        if (palette.label !== undefined) next.label = palette.label
        for (const mode of ['light', 'dark'] as const) {
          const colors: ChartSeriesColors | undefined = palette[mode]
          if (!colors) continue
          const selected: ChartSeriesColors = {}
          for (const field of CHART_SERIES_COLOR_FIELDS) {
            const value: string | undefined = colors[field]
            if (value !== undefined) selected[field] = value
          }
          next[mode] = selected
        }
        series[String(index)] = next
      }
      target.series = series
    }
    normalized[key] = target
  }
  return normalized
}
