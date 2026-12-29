import type { RegistryEntry, RegistryControl } from '@/models/theme-registry.model'
import variantCatalog from '@/registry/filament-component-variants.json'
import { attachDeclaredComponentCoverage } from '@/registry/component-inventory'
import { chartRegistryControls } from '@/registry/chart-appearance-catalog'

// Persisted variant IDs are compatibility identities, not invented Filament classes.
// Both mappings are emitted by support/resources/views/components/button/index.blade.php.
export function attachComponentCapabilities(entry: RegistryEntry): RegistryEntry {
  const button: boolean = entry.id === 'button.primary' || entry.id === 'button.secondary'
  const target: typeof variantCatalog.targets[number] | undefined = variantCatalog.targets.find((candidate: typeof variantCatalog.targets[number]): boolean => candidate.id === entry.id)
  const withCoverage: RegistryEntry = attachDeclaredComponentCoverage(entry)
  return {
    ...withCoverage,
    coverageStatus: withCoverage.controls.length || withCoverage.variants.length || withCoverage.states.length ? 'partial' : 'surface',
    controls: (chartRegistryControls(withCoverage.id) ?? withCoverage.controls).map((control: RegistryControl): RegistryControl => ({ ...control, controlKind: control.controlKind ?? 'css', supportLevel: 'verified', projection: ['preview-css', 'export-css'] })),
    variantAxis: button ? 'layout' : 'custom',
    variantSelectors: target ? Object.fromEntries(Object.entries(target.variantSelectors).filter((pair: [string, string | undefined]): pair is [string, string] => typeof pair[1] === 'string')) : {},
    stateSelectors: target ? Object.fromEntries(Object.entries(target.stateSelectors).filter((pair: [string, string | undefined]): pair is [string, string] => typeof pair[1] === 'string')) : {},
    selectorAliases: entry.id === 'form.control.text' ? { '.fi-fo-text-input .fi-input': 'form.product-name' } : {},
  }
}
