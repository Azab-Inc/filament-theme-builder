import type { ThemeMode } from '@/models/foundations.model'
import type { ChartSeriesColorField } from '@/models/chart-series-color-field.model'

export type ChartSeriesResetInput = { chartKey: string; seriesIndex: number; field: ChartSeriesColorField; mode: ThemeMode }
