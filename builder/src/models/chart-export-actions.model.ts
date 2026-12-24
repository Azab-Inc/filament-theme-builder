export type ChartExportActions = {
  exportChartConfig: () => void
  copyChartConfig: () => Promise<void>
  exportChartTrait: () => void
  copyChartTrait: () => Promise<void>
  exportChartModeSync: () => void
  copyChartModeSync: () => Promise<void>
  exportChartGuidance: () => void
  copyChartGuidance: () => Promise<void>
}
