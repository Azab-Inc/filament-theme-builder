import type { ChartRendererType } from '@/models/chart-renderer-type.model'
import type { ChartSeriesPalette } from '@/models/chart-series-palette.model'

export type ChartConfiguration = { type?: ChartRendererType; series?: Record<string, ChartSeriesPalette> }
