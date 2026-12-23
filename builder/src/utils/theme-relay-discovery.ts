import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { ContrastPairDefinition } from '@/models/contrast-pair-definition.model'
import { CONTRAST_EXCLUSIONS, CONTRAST_GUIDANCE_NOTICE, CONTRAST_PAIR_DEFINITIONS, CONTRAST_REQUIREMENT } from '@/registry/foundation-contrast-catalog'
import { FILAMENT_FOUNDATION_INVENTORY } from '@/registry/filament-foundation-inventory'
import { ALL_RAW_VISUAL_PROPERTIES } from '@/models/raw-overrides.model'
import { PALETTE_NAMES, PALETTE_SHADES } from '@/models/foundations.model'
import { KNOWN_EXPLICIT_PATHS } from '@/utils/foundation-validation-constants.util'
import type { CoverageManifestResult } from '@/models/coverage-manifest-result.model'
import { loadCoverageManifest } from '@/utils/coverage-manifest-source'
import { chartControlDiscovery } from '@/registry/chart-appearance-catalog'
import chartFixtureCatalog from '@/registry/filament-chart-fixtures.json'
import { CHART_LIMITS, CHART_RENDERER_TYPES, CHART_SERIES_COLOR_FIELDS } from '@/utils/chart-theme-constants'

export function buildThemeRelayDiscovery(registry: FilamentRegistry): Record<string, unknown> {
  const coverage: CoverageManifestResult = loadCoverageManifest()
  const foundationTargets: Array<Record<string, unknown>> = []
  for (const path of foundationPaths()) {
    const inventory: typeof FILAMENT_FOUNDATION_INVENTORY[number] | undefined = FILAMENT_FOUNDATION_INVENTORY.find((entry: typeof FILAMENT_FOUNDATION_INVENTORY[number]): boolean => entry.id === foundationInventoryId(path))
    foundationTargets.push({ target: { kind: 'foundation', path }, type: foundationType(path), modes: foundationModes(path), provenance: ['explicit', 'inherited', 'registry-default'], actions: ['read', 'preview', 'set', 'reset'], ...(inventory ? { mapping: inventory.mapping, property: inventory.property, selectors: inventory.selectors } : {}) })
  }
  const semanticTargets: Array<Record<string, unknown>> = registry.entries.flatMap((entry: typeof registry.entries[number]): Array<Record<string, unknown>> => entry.controls.flatMap((control: typeof entry.controls[number]): Array<Record<string, unknown>> => {
    if (control.supportLevel === 'unverified' || control.controlKind === 'renderer' || control.controlKind === 'runtime-config') return []
    const componentId: string = entry.family
    const contexts: Array<Record<string, string>> = [{ scope: 'global' }, { scope: 'component', componentId }, ...entry.variants.filter((variant: string): boolean => Boolean(entry.variantSelectors?.[variant])).flatMap((variant: string): Array<Record<string, string>> => [{ scope: 'variant', componentId, variantId: variant }, ...entry.states.filter((stateId: string): boolean => entry.stateSelectors?.[stateId] !== undefined).map((stateId: string): Record<string, string> => ({ scope: 'state', componentId, variantId: variant, stateId }))])]
      return contexts.map((scopeTarget: Record<string, string>): Record<string, unknown> => ({ target: { kind: 'semantic', targetId: entry.id, controlId: control.id, ...scopeTarget }, type: control.valueType, modes: ['light', 'dark'], provenance: ['explicit', 'inherited', control.defaultValue === undefined ? 'unresolved' : 'registry-default'], actions: ['read', 'preview', 'set', 'reset'], ...chartControlDiscovery(entry.id, control.id), ...(control.constraints ? { constraints: control.constraints } : {}) }))
  }))
  return {
    version: 1,
    source: 'browser-theme-registry',
    modes: ['light', 'dark'],
    provenance: ['explicit', 'inherited', 'registry-default', 'unresolved'],
    target_kinds: ['semantic', 'semantic-border', 'raw', 'foundation', 'palette-base', 'palette-shade', 'user-color', 'user-palette-base', 'user-palette-shade', 'panel-branding', 'contrast', 'coverage'],
    actions: ['read', 'preview', 'set', 'reset', 'link', 'unlink', 'create-color', 'create-palette', 'update', 'remove'],
    semantic_targets: semanticTargets,
    component_inventory: registry.inventory ?? [],
    foundation_targets: foundationTargets,
    palette_targets: {
      names: PALETTE_NAMES,
      shades: PALETTE_SHADES,
      base: { target: { kind: 'palette-base', name: '<name>' }, type: 'css-color', modes: ['light', 'dark'], provenance: ['explicit', 'inherited'], actions: ['read', 'preview', 'set', 'link', 'unlink', 'reset'] },
      shade_override: { target: { kind: 'palette-shade', name: '<name>', shade: '<shade>' }, type: 'css-color', modes: ['light', 'dark'], provenance: ['explicit', 'inherited', 'derived'], actions: ['read', 'preview', 'set', 'reset'] },
      derived_shades_are_read_only: true,
    },
    raw_target: { target: { kind: 'raw', selector: '<validated-selector>', property: '<property>' }, properties: ALL_RAW_VISUAL_PROPERTIES, modes: ['light', 'dark'], provenance: ['explicit', 'inherited'], actions: ['read', 'preview', 'set', 'link', 'unlink', 'reset'] },
    contrast_guidance: {
      scope: 'foundations',
      target: { kind: 'contrast' },
      modes: ['light', 'dark'],
      actions: ['read'],
      requirement: { standard: CONTRAST_REQUIREMENT.standard, minimumRatio: CONTRAST_REQUIREMENT.minimumRatio },
      notice: CONTRAST_GUIDANCE_NOTICE,
      exclusions: [...CONTRAST_EXCLUSIONS],
      pairs: CONTRAST_PAIR_DEFINITIONS.map((pair: ContrastPairDefinition): Record<string, unknown> => ({ id: pair.id, foreground: pair.foreground, foregroundLabel: pair.foregroundLabel, background: pair.background, backgroundLabel: pair.backgroundLabel, treatment: pair.treatment })),
    },
     panel_branding_targets: ['topNavigation', 'topbar'].map((setting: string): Record<string, unknown> => ({ target: { kind: 'panel-branding', setting }, type: 'boolean|null', values: [null, true, false], modes: ['shared'], provenance: ['explicit', 'inherited'], actions: ['read', 'preview', 'set', 'reset'] })),
    coverage_manifest: {
      scope: 'builder',
      target: { kind: 'coverage' },
      modes: ['shared'],
      actions: ['read'],
      schema: coverage.manifest.schema,
      minimumSupportedFilament: coverage.manifest.minimumSupportedFilament,
      latestTestedFilament: coverage.manifest.latestTestedFilament,
      entryCount: coverage.counts.total,
      counts: coverage.counts,
      gate: coverage.gate,
    },
    chart_targets: {
      target: { kind: 'chart', chartKey: '<chart-key>', property: 'type' },
      type_target: { kind: 'chart', chartKey: '<chart-key>', property: 'type' },
      series_target: { kind: 'chart', chartKey: '<chart-key>', property: 'series', seriesIndex: '<zero-based index>', field: '<color field>' },
      keys: Object.entries((chartFixtureCatalog as { charts: Record<string, { label: string; type: string; series: string[] }> }).charts).map(([chartKey, chart]: [string, { label: string; type: string; series: string[] }]): { chartKey: string; label: string; type: string; series: Array<{ seriesIndex: number; label: string }> } => ({
        chartKey,
        label: chart.label,
        type: chart.type,
        series: chart.series.map((label: string, seriesIndex: number): { seriesIndex: number; label: string } => ({ seriesIndex, label })),
      })),
      types: [...CHART_RENDERER_TYPES],
      color_fields: [...CHART_SERIES_COLOR_FIELDS],
      color_format: 'hex or rgba()',
      limits: CHART_LIMITS,
      chart_key_pattern: '^[a-z][a-z0-9-]{0,63}$',
      series_index_pattern: '^(?:0|[1-9]\\d?)$',
      modes: ['light', 'dark'],
      actions: ['read', 'preview', 'set', 'reset'],
      requires_generated_integration: true,
    },
    unsupported: [{ target: 'customCss', reason: 'unrestricted custom CSS is not available through the typed MCP boundary' }],
  }
}

function foundationPaths(): string[] {
  const paths: string[] = []
  for (const path of KNOWN_EXPLICIT_PATHS) {
    if (path.startsWith('palettes.')) continue
    const parts: string[] = path.split('.')
    if (['density', 'radius', 'borderWidth', 'shadow'].includes(path)) { if (!paths.includes(path)) paths.push(path); continue }
    if (parts.length === 2 || (parts.length === 3 && (parts[0] === 'surfaces' || parts[0] === 'borders' || parts[0] === 'text'))) {
      const base: string = parts.length === 3 ? `${parts[0]}.${parts[1]}` : path
      if (!paths.includes(base)) paths.push(base)
    }
  }
  return paths
}

function foundationInventoryId(path: string): string {
  if (path.startsWith('surfaces.')) return path.replace('surfaces.', 'surface.')
  if (path.startsWith('borders.')) return path.replace('borders.', 'border.')
  if (path.startsWith('text.')) return path
  return path
}

function foundationType(path: string): string {
  if (path.startsWith('typography.')) return 'font-family'
  if (path.startsWith('spacing.')) return 'number'
  if (path === 'borderWidth') return 'number'
  if (path === 'density') return 'enum:compact|default|spacious'
  if (path === 'radius') return 'enum:none|sm|md|lg|xl|full'
  if (path === 'shadow') return 'enum:none|sm|md|lg|xl'
  return 'css-color'
}

function foundationModes(path: string): string[] { return ['density', 'radius', 'borderWidth', 'shadow'].includes(path) || path.startsWith('typography.') || path.startsWith('spacing.') ? ['shared'] : ['light', 'dark'] }
