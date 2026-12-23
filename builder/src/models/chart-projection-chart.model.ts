import type { ChartProjectionSeries } from '@/models/chart-projection-series.model'
import type { ChartRendererType } from '@/models/chart-renderer-type.model'

export type ChartProjectionChart = { type?: ChartRendererType; series?: Record<string, ChartProjectionSeries> }
