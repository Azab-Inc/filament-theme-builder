export type ChartInspectorTargetId =
  | 'chart.surface'
  | 'chart.axes.x'
  | 'chart.axes.y'
  | 'chart.legend'
  | 'chart.tooltip'
  | `chart.series.${number}`
