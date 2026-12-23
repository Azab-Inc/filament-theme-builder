import type { ChartInventoryEntry } from '@/models/chart-theme.model'

export type PreviewChartsEvent = { type: 'ftb:preview:charts'; protocolVersion: 1; charts: readonly ChartInventoryEntry[] }
