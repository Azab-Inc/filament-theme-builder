import type { ChartRendererType } from '@/models/chart-renderer-type.model'

export type ChartFixtureDefinition = {
  readonly label: string
  readonly type: ChartRendererType
  readonly series: readonly string[]
}
