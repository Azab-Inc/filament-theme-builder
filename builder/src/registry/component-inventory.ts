import type { ComponentInventoryEntry } from '@/models/component-inventory-entry.model'
import type { CoverageManifestEntry } from '@/models/coverage-manifest-entry.model'
import type { RegistryControlKind } from '@/models/registry-control-kind.model'
import type { RegistryEntry } from '@/models/theme-registry.model'
import inventory from '@/registry/component-inventory.json'
import manifestMarkdown from '@/registry/coverage-manifest.md?raw'
import { parseCoverageManifest } from '@/utils/coverage-manifest'

export function resolveComponentAcceptance(row: Pick<CoverageManifestEntry, 'id' | 'status'>, mechanism: readonly RegistryControlKind[]): ComponentInventoryEntry['acceptance'] {
  if (row.status === 'not-applicable') return 'not-applicable'
  if (mechanism.includes('renderer') || row.id === 'infolist.entry.code') return 'blocked'
  return 'open'
}

export function buildComponentInventory(entries: readonly RegistryEntry[]): readonly ComponentInventoryEntry[] {
  return Object.freeze(parseCoverageManifest(manifestMarkdown).entries.map((row: CoverageManifestEntry): ComponentInventoryEntry => {
    const declaration: typeof inventory[number] | undefined = inventory.find((candidate: typeof inventory[number]): boolean => candidate.id === row.id)
    const owners: readonly RegistryEntry[] = entries.filter((entry: RegistryEntry): boolean => row.registryRefs.includes(entry.id))
    const selectors: readonly string[] = Object.freeze([...new Set(owners.flatMap((entry: RegistryEntry): readonly string[] => entry.selectors))])
    const mechanism: readonly RegistryControlKind[] = declaration ? declaration.mechanism.map((kind: string): RegistryControlKind => {
      if (kind !== 'css' && kind !== 'css-variable' && kind !== 'renderer' && kind !== 'runtime-config') throw new Error(`Unknown inventory mechanism: ${kind}`)
      return kind
    }) : ['css']
    return Object.freeze({
      id: row.id, registryRefs: Object.freeze([...row.registryRefs]), selectors,
      coverageStatus: owners.length ? 'partial' : 'absent',
      acceptance: resolveComponentAcceptance(row, mechanism),
      mechanism: Object.freeze(mechanism), declaredRoots: declaration?.declaredRoots ?? '',
      variantAxes: declaration?.variantAxes ?? 'default', declaredStates: Object.freeze([...(declaration?.declaredStates ?? ['default'])]),
      source: declaration?.source ?? 'COVERAGE.md', gap: row.evidence,
    })
  }))
}
