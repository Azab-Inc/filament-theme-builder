import type { ThemeMode } from '@/models/foundations.model'
import type { ChartRendererType, ChartSeriesColorField } from '@/models/chart-theme.model'
import type { ChartSeriesColorInput } from '@/models/chart-series-color-input.model'
import type { ChartSeriesResetInput } from '@/models/chart-series-reset-input.model'
import type { ChartSeriesModeResetInput } from '@/models/chart-series-mode-reset-input.model'

export type {
  ChartSeriesColorInput,
  ChartSeriesResetInput,
  ChartSeriesModeResetInput,
}

export type ThemeChartActions = {
  setChartType: (chartKey: string, type: ChartRendererType) => void
  resetChartType: (chartKey: string) => void
  setChartSeriesColor: (input: ChartSeriesColorInput) => void
  resetChartSeriesColor: (input: ChartSeriesResetInput) => void
  resetChartSeries: (input: ChartSeriesModeResetInput) => void
  resolveChartType: (chartKey: string) => ChartRendererType | undefined
  resolveChartSeriesColor: (chartKey: string, seriesIndex: number, field: ChartSeriesColorField, mode: ThemeMode) => string | undefined
}
