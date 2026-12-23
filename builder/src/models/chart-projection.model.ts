import type { ChartProjectionChart } from '@/models/chart-projection-chart.model'

export type ChartProjection = { schemaVersion: 1; mode: 'light' | 'dark'; charts: Record<string, ChartProjectionChart> }
