export type ChartAppearanceControl = Readonly<{
  targetId: string
  id: string
  label: string
  group: string
  selector: string
  property: string
  type: 'color' | 'number' | 'string'
  defaultValue?: string | number
  min?: number
  max?: number
  keywords?: readonly string[]
  chartTypes?: readonly string[]
}>
