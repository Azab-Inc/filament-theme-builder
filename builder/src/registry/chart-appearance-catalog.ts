import catalog from '@/registry/filament-chart-controls.json'
import type { ChartAppearanceControl } from '@/models/chart-appearance-control.model'
import type { RegistryControl } from '@/models/theme-registry.model'

export const CHART_APPEARANCE_CONTROLS: readonly ChartAppearanceControl[] = catalog as readonly ChartAppearanceControl[]
export const NATIVE_CHART_TYPES: readonly string[] = ['line', 'bar', 'pie', 'doughnut', 'polarArea', 'radar', 'scatter', 'bubble']

export function chartRegistryControls(targetId: string): readonly RegistryControl[] | undefined {
  const controls: readonly ChartAppearanceControl[] = CHART_APPEARANCE_CONTROLS.filter((control: ChartAppearanceControl): boolean => control.targetId === targetId)
  if (!controls.length) return undefined
  return controls.map((control: ChartAppearanceControl): RegistryControl => ({
    id: control.id, valueType: control.type, controlKind: control.property.startsWith('--') ? 'css-variable' : 'css',
    supportLevel: 'verified', projection: ['preview-css', 'export-css'],
    ...(control.defaultValue === undefined ? {} : { defaultValue: control.defaultValue }),
    constraints: control.type === 'number' ? { min: control.min, max: control.max }
      : { pattern: control.keywords ? new RegExp(`^(?:${control.keywords.join('|')})$`) : /^#[\da-f]{6}(?:[\da-f]{2})?$/i },
  }))
}

export function chartControlApplies(control: ChartAppearanceControl, chartType: string | null): boolean {
  return !control.chartTypes || (chartType !== null && control.chartTypes.includes(chartType))
}

export function chartControlDiscovery(targetId: string, controlId: string): Record<string, unknown> {
  const control: ChartAppearanceControl | undefined = CHART_APPEARANCE_CONTROLS.find((candidate: ChartAppearanceControl): boolean => candidate.targetId === targetId && candidate.id === controlId)
  return control ? { label: control.label, css_selector: control.selector, css_property: control.property, ...(control.keywords ? { values: control.keywords } : {}), ...(control.chartTypes ? { applies_to_chart_types: control.chartTypes } : {}) } : {}
}
