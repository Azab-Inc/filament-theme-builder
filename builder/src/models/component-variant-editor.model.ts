import type { Ref, ComputedRef } from 'vue'
import type { RegistryEntry, RegistryControl } from '@/models/theme-registry.model'
import type { ResolveRequest, ThemeScope } from '@/models/theme.model'

export type ComponentVariantEditor = {
  entries: readonly RegistryEntry[]
  targetId: Ref<string>
  variantId: Ref<string>
  stateId: Ref<string>
  scope: Ref<ThemeScope>
  controlId: Ref<string>
  entry: ComputedRef<RegistryEntry>
  controls: ComputedRef<readonly RegistryControl[]>
  variants: ComputedRef<readonly string[]>
  states: ComputedRef<readonly string[]>
  request: ComputedRef<ResolveRequest>
  value: ComputedRef<string>
  explicit: ComputedRef<boolean>
  source: ComputedRef<string>
  resetKey: Ref<number>
  setValue: (event: Event) => void
  reset: () => void
}
