import type { ChartInventorySeries } from '@/models/chart-inventory-series.model'
import type { ChartRendererType } from '@/models/chart-renderer-type.model'

export type ChartInventoryEntry = { key: string; type: ChartRendererType; nativeType: ChartRendererType; series: readonly ChartInventorySeries[] }
