import type { ChartRendererType } from '@/models/chart-renderer-type.model'
import type { ChartSeriesColorField } from '@/models/chart-series-color-field.model'

export const CHART_RENDERER_TYPES: readonly ChartRendererType[] = ['line', 'bar', 'pie', 'doughnut', 'polarArea', 'radar', 'scatter', 'bubble']
export const CHART_SERIES_COLOR_FIELDS: readonly ChartSeriesColorField[] = ['background', 'border', 'pointBackground', 'pointBorder', 'hoverBackground', 'hoverBorder']
export const CHART_LIMITS: { readonly maxCharts: number; readonly maxSeries: number; readonly maxLabelLength: number; readonly maxKeyLength: number } = { maxCharts: 16, maxSeries: 32, maxLabelLength: 120, maxKeyLength: 64 }
export const CHART_KEY_PATTERN: RegExp = /^[a-z][a-z0-9-]{0,63}$/
export const CHART_SERIES_INDEX_PATTERN: RegExp = /^(?:0|[1-9]\d?)$/
