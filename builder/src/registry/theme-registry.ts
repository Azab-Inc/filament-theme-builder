import type {
  FilamentRegistry,
  RegistryEntry,
  RegistryLookupEvidence,
  RegistryLookupResult,
} from '@/models/theme-registry.model'
import type { InspectorResolution, InspectorTargetEvidence } from '@/utils/inspector-protocol'
import { createRegistryCatalog } from '@/registry/theme-registry-catalog'
import { lookupRegistryEntry as lookup } from '@/registry/theme-registry-lookup'
import { resolveInspectorTarget as resolveInspector } from '@/registry/theme-registry-lookup'
import { validateRegistry as validate } from '@/registry/theme-registry-validation'
import { buildComponentInventory } from '@/registry/component-inventory'
import type { ComponentInventoryEntry } from '@/models/component-inventory-entry.model'

export { SUPPORTED_FILAMENT_COMPATIBILITY } from '@/registry/theme-registry-catalog'

let canonicalRegistry: (FilamentRegistry & { inventory: readonly ComponentInventoryEntry[] }) | undefined

export function createThemeRegistry(): FilamentRegistry & { inventory: readonly ComponentInventoryEntry[] } {
  if (canonicalRegistry) return canonicalRegistry
  const registry: FilamentRegistry = validate(createRegistryCatalog())
  canonicalRegistry = Object.freeze({ ...registry, inventory: buildComponentInventory(registry.entries) })
  return canonicalRegistry
}

export function validateRegistry(entries: readonly RegistryEntry[]): FilamentRegistry {
  return validate(entries)
}

export function lookupRegistryEntry(
  registry: FilamentRegistry,
  evidence: RegistryLookupEvidence,
): RegistryLookupResult {
  return lookup(registry, evidence)
}

export function resolveInspectorTarget(
  registry: FilamentRegistry,
  evidence: InspectorTargetEvidence,
): InspectorResolution {
  return resolveInspector(registry, evidence)
}
