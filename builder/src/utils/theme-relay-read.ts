import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { PaletteName, ThemeMode } from '@/models/foundations.model'
import type { ThemeRelayIntent } from '@/models/theme-relay-intent.model'
import type { ThemeRelayReadResult } from '@/models/theme-relay-read.model'
import type { ThemeStateCurrent, ThemeValue } from '@/models/theme.model'
import { analyzeThemeContrast } from '@/utils/foundation-contrast'
import { resolveThemeValue } from '@/utils/theme-resolver'
import { resolveModeValue, isExplicitPath } from '@/utils/foundation-provenance'
import { resolvePaletteShade } from '@/utils/theme-store-palettes'
import { getPath } from '@/utils/theme-store-helpers'
import { isSharedFoundationPath } from '@/utils/theme-relay-intent-validation'
import { loadCoverageManifest } from '@/utils/coverage-manifest-source'
import { resolveChartSeriesColor } from '@/utils/chart-theme-validation'

export function readThemeRelayTarget(state: ThemeStateCurrent, intent: ThemeRelayIntent, registry: FilamentRegistry, themeId: string, revision: number): ThemeRelayReadResult {
  if (intent.target.kind === 'coverage') {
    return { themeId, revision, mode: 'shared', target: intent.target, effective: null, provenance: 'derived', coverage: loadCoverageManifest() }
  }
  const mode: ThemeMode | 'shared' = targetMode(intent.target, intent.mode)
  const target: ThemeRelayIntent['target'] = intent.target
  if (target.kind === 'contrast') {
    const contrastMode: ThemeMode = mode === 'shared' ? 'light' : mode
    return { themeId, revision, mode: contrastMode, target, effective: null, provenance: 'derived', contrast: analyzeThemeContrast(state, contrastMode) }
  }
  const resolved: { effective: ThemeValue | null; provenance: ThemeRelayReadResult['provenance'] } = readValue(state, target, mode, registry)
  return { themeId, revision, mode, target, effective: resolved.effective, provenance: resolved.provenance }
}

function readValue(state: ThemeStateCurrent, target: ThemeRelayIntent['target'], mode: ThemeMode | 'shared', registry: FilamentRegistry): { effective: ThemeValue | null; provenance: ThemeRelayReadResult['provenance'] } {
  if (target.kind === 'panel-branding') {
    const value: boolean | null = state.branding[target.setting]
    return { effective: value, provenance: value === null ? 'inherited' : 'explicit' }
  }
  if (target.kind === 'chart') {
    if (target.property === 'type') {
      const type: string | undefined = state.charts[target.chartKey]?.type
      return { effective: type ?? null, provenance: type === undefined ? 'unresolved' : 'explicit' }
    }
    const chartMode: ThemeMode = mode === 'shared' || mode === undefined ? 'light' : mode
    const color: string | undefined = resolveChartSeriesColor(state.charts, target.chartKey, target.seriesIndex, target.field, chartMode)
    return { effective: color ?? null, provenance: color === undefined ? 'unresolved' : 'explicit' }
  }
  if (target.kind === 'semantic') {
    const result: ReturnType<typeof resolveThemeValue> = resolveThemeValue(state, registry, { targetId: target.targetId, controlId: target.controlId, ...(target.componentId ? { componentId: target.componentId } : {}), ...(target.variantId ? { variantId: target.variantId } : {}), ...(target.stateId ? { stateId: target.stateId } : {}), mode: mode === 'shared' ? 'light' : mode })
    if (result.status !== 'resolved') return { effective: null, provenance: 'unresolved' }
    return { effective: result.value, provenance: result.source === 'registry-default' ? 'registry-default' : 'explicit' }
  }
  if (target.kind === 'palette-base' || target.kind === 'palette-shade') {
  const palette: ThemeStateCurrent['foundations']['palettes'][PaletteName] = state.foundations.palettes[target.name]
    const paletteMode: ThemeMode = mode === 'shared' ? 'light' : mode
    const effective: string = target.kind === 'palette-base' ? paletteMode === 'dark' ? palette.dark?.base ?? palette.base : palette.base : resolvePaletteShade(palette, target.shade, paletteMode)
    const explicitPath: string = target.kind === 'palette-base' ? `palettes.${target.name}.${paletteMode === 'dark' ? 'dark.' : ''}base` : `palettes.${target.name}.${paletteMode === 'dark' ? 'dark.' : ''}overrides.${target.shade}`
    return { effective, provenance: isExplicitPath(state.foundations, explicitPath) ? 'explicit' : 'inherited' }
  }
  if (target.kind === 'foundation') {
    const values: unknown = getPath(state.foundations as unknown as Record<string, unknown>, target.path)
    if (isSharedFoundationPath(target.path)) return { effective: values as ThemeValue, provenance: isExplicitPath(state.foundations, target.path) ? 'explicit' : 'inherited' }
    if (typeof values !== 'object' || values === null || !('light' in values)) return { effective: null, provenance: 'unresolved' }
    const typedValues: { light: ThemeValue; dark: ThemeValue } = values as { light: ThemeValue; dark: ThemeValue }
    const foundationMode: ThemeMode = mode === 'shared' ? 'light' : mode
    const effective: ThemeValue = resolveModeValue(state.foundations, typedValues, target.path.split('.')[0]!, target.path.split('.').slice(1).join('.'), foundationMode)
    return { effective, provenance: isExplicitPath(state.foundations, `${target.path}.${foundationMode}`) ? 'explicit' : 'inherited' }
  }
  return { effective: null, provenance: 'unresolved' }
}

function targetMode(target: ThemeRelayIntent['target'], requested?: ThemeMode): ThemeMode | 'shared' {
  if (target.kind === 'chart') return target.property === 'type' ? 'shared' : requested ?? 'light'
  if (target.kind === 'foundation' && isSharedFoundationPath(target.path)) return 'shared'
  return requested ?? 'light'
}
