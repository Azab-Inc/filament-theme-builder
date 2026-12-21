import type { RegistryEntry, RegistryControl } from '@/models/theme-registry.model'
import { isSafeRegistrySelector } from '@/registry/registry-selector-validation'

export function hasProjection(entry: RegistryEntry, variant?: string, state?: string): boolean {
  if (variant !== undefined && (!entry.variants.includes(variant) || (entry.variantSelectors && !Object.prototype.hasOwnProperty.call(entry.variantSelectors, variant)))) return false
  if (state !== undefined && (!entry.states.includes(state) || (entry.stateSelectors && !Object.prototype.hasOwnProperty.call(entry.stateSelectors, state)))) return false
  return true
}

export function validateComponentCapabilities(entry: RegistryEntry): void {
  for (const [variant, selector] of Object.entries(entry.variantSelectors ?? {})) {
    if (!entry.variants.includes(variant)) throw new Error(`Unknown variant selector: ${entry.id}.${variant}`)
    if (!isSafeRegistrySelector(selector) && !(entry.id === 'form.product-name' && selector === '[id="form.product_name"]')) throw new Error(`Invalid variant selector: ${entry.id}.${variant}`)
  }
  for (const [state, suffix] of Object.entries(entry.stateSelectors ?? {})) {
    if (!entry.states.includes(state) || !['default', 'hover', 'focus'].includes(state) || suffix !== (state === 'default' ? '' : `:${state}`)) throw new Error(`Unknown state selector: ${entry.id}.${state}`)
  }
  entry.controls.forEach((control: RegistryControl): void => {
    if (!control.controlKind || !['css', 'css-variable', 'renderer', 'runtime-config'].includes(control.controlKind)) throw new Error(`Invalid control kind: ${entry.id}.${control.id}`)
    if (control.supportLevel !== 'verified') throw new Error(`Unverified control exposed: ${entry.id}.${control.id}`)
    if (!control.projection?.length || control.projection.some((projection: string): boolean => !['preview-css', 'preview-renderer', 'export-css', 'export-php', 'export-js'].includes(projection))) throw new Error(`Invalid projection: ${entry.id}.${control.id}`)
    if ((control.controlKind === 'renderer' || control.controlKind === 'runtime-config') && control.projection?.some((projection: string): boolean => projection === 'preview-css' || projection === 'export-css')) throw new Error(`Renderer control cannot emit CSS: ${entry.id}.${control.id}`)
  })
}
