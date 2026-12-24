import type { MockChart } from './chart-export-mock-chart.model'

export type ChartWindow = Window & {
  Alpine?: { $data: (root: Element) => { getChart: () => MockChart | null } }
  Livewire?: { hook: (name: string, callback: (payload: { succeed?: (callback: () => void) => void }) => void) => void }
  __filamentThemeBuilderChartModeSync?: { installed: boolean; apply: () => void; update: (config: unknown) => boolean }
}
