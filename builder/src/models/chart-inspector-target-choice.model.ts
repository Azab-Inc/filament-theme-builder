import type { ChartInspectorTargetId } from '@/models/chart-inspector-target-id.model'

export type ChartInspectorTargetChoice = {
  readonly id: ChartInspectorTargetId
  readonly chartKey?: string
}
