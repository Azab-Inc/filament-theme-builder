import type { ChartSeriesColorField } from '@/models/chart-theme.model'

export const CHART_EXPORT_SCHEMA_VERSION: number = 1
export const CHART_CONFIG_FILENAME: string = 'filament-theme-builder.php'
export const CHART_TRAIT_FILENAME: string = 'InteractsWithFilamentThemeCharts.php'
export const CHART_MODE_SYNC_FILENAME: string = 'filament-theme-chart-mode-sync.js'
export const CHART_GUIDANCE_FILENAME: string = 'filament-theme-chart-guidance.txt'
export const CHART_DATASET_PROPERTY_NAMES: Readonly<Record<ChartSeriesColorField, string>> = {
  background: 'backgroundColor',
  border: 'borderColor',
  pointBackground: 'pointBackgroundColor',
  pointBorder: 'pointBorderColor',
  hoverBackground: 'hoverBackgroundColor',
  hoverBorder: 'hoverBorderColor',
}
