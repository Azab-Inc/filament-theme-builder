import type { ThemeMode } from '@/models/foundations.model'
import type { ChartRendererType, ChartSeriesColorField } from '@/models/chart-theme.model'
import type { ThemeStoreContext } from '@/models/theme-store.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ChartSeriesColorInput, ChartSeriesModeResetInput, ChartSeriesResetInput, ThemeChartActions } from '@/models/theme-chart-actions.model'
import { isChartKey, resolveChartSeriesColor } from '@/utils/chart-theme-validation'
import {
  applyChartSeriesColorMutation,
  applyChartTypeMutation,
  clearChartSeriesColorMutation,
  clearChartSeriesMutation,
  clearChartTypeMutation,
} from '@/utils/chart-theme-mutations'

export function useThemeChartActions({ theme, commit = (candidate: ThemeStateCurrent): void => { theme.value = candidate } }: ThemeStoreContext): ThemeChartActions {
  function commitResult(next: ThemeStateCurrent | null): void {
    if (next !== null) commit(next)
  }

  return {
    setChartType: (chartKey: string, type: ChartRendererType): void => { commitResult(applyChartTypeMutation(theme.value, chartKey, type)) },
    resetChartType: (chartKey: string): void => { commitResult(clearChartTypeMutation(theme.value, chartKey)) },
    setChartSeriesColor: (input: ChartSeriesColorInput): void => { commitResult(applyChartSeriesColorMutation(theme.value, input)) },
    resetChartSeriesColor: (input: ChartSeriesResetInput): void => { commitResult(clearChartSeriesColorMutation(theme.value, input)) },
    resetChartSeries: (input: ChartSeriesModeResetInput): void => { commitResult(clearChartSeriesMutation(theme.value, input)) },
    resolveChartType: (chartKey: string): ChartRendererType | undefined => (isChartKey(chartKey) ? theme.value.charts[chartKey]?.type : undefined),
    resolveChartSeriesColor: (chartKey: string, seriesIndex: number, field: ChartSeriesColorField, mode: ThemeMode): string | undefined => resolveChartSeriesColor(theme.value.charts, chartKey, seriesIndex, field, mode),
  }
}
