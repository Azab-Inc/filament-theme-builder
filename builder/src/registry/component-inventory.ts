import type { ComponentInventoryEntry } from '@/models/component-inventory-entry.model'
import type { CoverageManifestEntry } from '@/models/coverage-manifest-entry.model'
import type { RegistryControlKind } from '@/models/registry-control-kind.model'
import type { RegistryEntry } from '@/models/theme-registry.model'
import inventory from '@/registry/component-inventory.json'
import manifestMarkdown from '@/registry/coverage-manifest.md?raw'
import { parseCoverageManifest } from '@/utils/coverage-manifest'

const approvedAdvancedPathIds: readonly string[] = ['dashboard.chart', 'dashboard.chart.series', 'dashboard.chart.axes', 'dashboard.chart.legend', 'infolist.entry.code']
const batchACoverageIds: readonly string[] = [
  'widget.custom', 'dashboard.chart', 'dashboard.chart.series', 'dashboard.chart.axes', 'dashboard.chart.legend', 'dashboard.chart.tooltip', 'dashboard.stats', 'dashboard.stats.stat', 'dashboard.stats.sparkline', 'dashboard.table', 'account.widget', 'filament-info.widget',
  'form.section', 'form.layout.callout', 'form.layout.empty-state', 'form.layout.fieldset', 'form.layout.flex', 'form.layout.form', 'form.layout.fused-group', 'form.layout.grid', 'form.layout.icon', 'form.layout.image', 'form.layout.text', 'form.layout.unordered-list', 'form.layout.tabs', 'form.layout.wizard', 'form.layout.actions',
  'infolist.entry.text', 'infolist.entry.icon', 'infolist.entry.image', 'infolist.entry.color', 'infolist.entry.code', 'infolist.entry.key-value', 'infolist.entry.repeatable', 'infolist.layout.flex',
]

function variantTokens(axes: string): string[] {
  const tokens: string[] = axes.split(',').flatMap((axis: string): string[] => axis.split('/')).map((axis: string): string => axis.trim().toLowerCase().replace(/^has\s+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')).filter((token: string): boolean => token.length > 0 && token !== 'default')
  return [...new Set(tokens)]
}

export function declaredComponentCoverage(id: string): { variants: readonly string[]; states: readonly string[] } {
  const declaration: typeof inventory[number] | undefined = inventory.find((candidate: typeof inventory[number]): boolean => candidate.id === id)
  if (!declaration) return { variants: [], states: ['default'] }
  return { variants: variantTokens(declaration.variantAxes), states: [...declaration.declaredStates] }
}

export function attachDeclaredComponentCoverage(entry: RegistryEntry): RegistryEntry {
  if (!batchACoverageIds.includes(entry.id)) return entry
  const sourceIds: readonly string[] = entry.id === 'dashboard.chart'
    ? ['dashboard.chart', 'dashboard.chart.series', 'dashboard.chart.axes', 'dashboard.chart.legend', 'dashboard.chart.tooltip']
    : [entry.id]
  const declared: { variants: readonly string[]; states: readonly string[] } = {
    variants: [...new Set(sourceIds.flatMap((id: string): readonly string[] => declaredComponentCoverage(id).variants))],
    states: [...new Set(sourceIds.flatMap((id: string): readonly string[] => declaredComponentCoverage(id).states))],
  }
  return {
    ...entry,
    variants: [...new Set([...entry.variants, ...declared.variants])],
    states: [...new Set([...entry.states, ...declared.states])],
  }
}

export function resolveComponentAcceptance(row: Pick<CoverageManifestEntry, 'id' | 'status'>, mechanism: readonly RegistryControlKind[], coverage?: { variants: readonly string[]; states: readonly string[] }): ComponentInventoryEntry['acceptance'] {
  if (row.status === 'not-applicable') return 'not-applicable'
  if (row.status === 'supported') {
    if (approvedAdvancedPathIds.includes(row.id)) return 'verified'
    const declared: { variants: readonly string[]; states: readonly string[] } = declaredComponentCoverage(row.id)
    const covers: boolean = Boolean(coverage) && declared.states.every((state: string): boolean => coverage!.states.includes(state)) && declared.variants.every((variant: string): boolean => coverage!.variants.includes(variant))
    return covers ? 'verified' : 'open'
  }
  if (approvedAdvancedPathIds.includes(row.id)) return 'open'
  if (mechanism.includes('renderer')) return 'blocked'
  return 'open'
}

export function buildComponentInventory(entries: readonly RegistryEntry[]): readonly ComponentInventoryEntry[] {
  return Object.freeze(parseCoverageManifest(manifestMarkdown).entries.map((row: CoverageManifestEntry): ComponentInventoryEntry => {
    const declaration: typeof inventory[number] | undefined = inventory.find((candidate: typeof inventory[number]): boolean => candidate.id === row.id)
    const owners: readonly RegistryEntry[] = entries.filter((entry: RegistryEntry): boolean => row.registryRefs.includes(entry.id))
    const selectors: readonly string[] = Object.freeze([...new Set(owners.flatMap((entry: RegistryEntry): readonly string[] => entry.selectors))])
    const coverage: { variants: readonly string[]; states: readonly string[] } = {
      variants: Object.freeze([...new Set(owners.flatMap((entry: RegistryEntry): readonly string[] => entry.variants))]),
      states: Object.freeze([...new Set(owners.flatMap((entry: RegistryEntry): readonly string[] => entry.states))]),
    }
    const mechanism: readonly RegistryControlKind[] = declaration ? declaration.mechanism.map((kind: string): RegistryControlKind => {
      if (kind !== 'css' && kind !== 'css-variable' && kind !== 'renderer' && kind !== 'runtime-config') throw new Error(`Unknown inventory mechanism: ${kind}`)
      return kind
    }) : ['css']
    return Object.freeze({
      id: row.id, registryRefs: Object.freeze([...row.registryRefs]), selectors,
      coverageStatus: owners.length ? 'partial' : 'absent',
      acceptance: resolveComponentAcceptance(row, mechanism, coverage),
      mechanism: Object.freeze(mechanism), declaredRoots: declaration?.declaredRoots ?? '',
      variantAxes: declaration?.variantAxes ?? 'default', declaredStates: Object.freeze([...(declaration?.declaredStates ?? ['default'])]),
      source: declaration?.source ?? 'COVERAGE.md', gap: row.evidence,
    })
  }))
}
