import type { FilamentRegistry, RegistryEntry } from '@/models/theme-registry.model'
import { freezeEntry } from '@/registry/theme-registry-validation-freeze'
import { validateEntry } from '@/registry/theme-registry-validation-entry'

const compatibilityPattern = /^(\d+)\.x$/

export function validateRegistry(entries: readonly RegistryEntry[]): FilamentRegistry {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('Registry must contain entries')
  }
  const ids = new Set<string>()
  const paddingIds = new Set<string>()
  const selectors: Map<string, string> = new Map<string, string>()
  for (const entry of entries) {
    for (const [selector, ownerId] of Object.entries(entry.selectorAliases ?? {})) {
      const owner: RegistryEntry | undefined = entries.find((candidate: RegistryEntry): boolean => candidate.id === ownerId)
      if (!entry.selectors.includes(selector) || !owner?.selectors.includes(selector) || ownerId === entry.id || owner.selectorAliases?.[selector]) throw new Error(`Invalid selector alias for ${entry.id}`)
    }
  }
  const validatedEntries: RegistryEntry[] = entries
    .map((entry) => {
      validateEntry(entry, ids, compatibilityPattern, paddingIds)
      for (const selector of entry.selectors) {
        if (entry.selectorAliases?.[selector]) continue
        const owner: string | undefined = selectors.get(selector)
        if (owner && entry.selectorAliases?.[selector] !== owner) throw new Error(`Duplicate registry selector: ${selector}; use an explicit alias`)
        if (!owner) selectors.set(selector, entry.id)
      }
      ids.add(entry.id)
      return freezeEntry(entry)
    })
    .sort((left, right) => left.id.localeCompare(right.id))
  if (
    new Set(validatedEntries.map(({ filamentCompatibility }) => filamentCompatibility)).size !== 1
  ) {
    throw new Error('Compatibility metadata must be consistent across registry entries')
  }
  return Object.freeze({ entries: Object.freeze(validatedEntries) })
}
