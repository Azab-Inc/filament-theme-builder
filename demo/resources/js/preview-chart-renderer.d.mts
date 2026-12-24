export type PreviewChartRendererOptions = {
  document: Document
  window: Window
  fixtures: { contract: 'ftb-demo-chart-fixtures@1'; schemaVersion: 1; pages: Record<string, string[]>; charts: Record<string, { label: string; type: string; series: string[] }> }
  variants: { types: string[]; colorFields: string[]; limits: { maxCharts: number; maxSeries: number; maxLabelLength: number; maxKeyLength: number }; chartKeyPattern: string; seriesIndexPattern: string }
  notify?: (charts: Array<{ key: string; type: string; nativeType: string; series: Array<{ index: number; label: string; shape: string }> }>) => void
  warn?: (...args: unknown[]) => void
}

export default function createPreviewChartRenderer(options: PreviewChartRendererOptions): {
  sync(): void
  setProjection(projection: unknown): void
  targetsFor(node: unknown): Array<{ id: string; label: string; chartKey?: string; seriesIndex?: number }>
  isManaged(root: Element): boolean
  inventory(): Array<{ key: string; type: string; nativeType: string; series: Array<{ index: number; label: string; shape: string }> }>
  isAcceptedProjection(projection: unknown, mode: 'light' | 'dark', charts: unknown): boolean
  validCharts(charts: unknown): boolean
  datasetShape(data: unknown): 'number' | 'scatter' | 'bubble' | 'mixed' | 'unknown'
  typeCompatible(type: string, datasets: readonly unknown[]): boolean
  deriveProjection(charts: unknown, mode: 'light' | 'dark'): unknown
}
