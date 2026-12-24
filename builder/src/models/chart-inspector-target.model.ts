import type { ChartInspectorTargetId } from '@/models/chart-inspector-target-id.model'

export type ChartInspectorTarget = {
  readonly id: ChartInspectorTargetId
  readonly label: string
  readonly chartKey?: string
  readonly seriesIndex?: number
}
