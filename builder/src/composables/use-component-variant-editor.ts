import { computed, ref, watch, type Ref, type ComputedRef } from 'vue'
import type { ThemeMode } from '@/models/foundations.model'
import type { RegistryEntry, RegistryControl } from '@/models/theme-registry.model'
import type { ResolveRequest, ThemeOverride, ThemeScope, ResolveResult } from '@/models/theme.model'
import type { ComponentVariantEditor } from '@/models/component-variant-editor.model'
import { createThemeRegistry } from '@/registry/theme-registry'
import { useThemeStore } from '@/stores/theme'
import { isColorFieldValueValid } from '@/utils/color-field-validation'

export function useComponentVariantEditor(mode: Ref<ThemeMode>): ComponentVariantEditor {
  const store: ReturnType<typeof useThemeStore> = useThemeStore()
  const entries: readonly RegistryEntry[] = createThemeRegistry().entries.filter((candidate: RegistryEntry): boolean => candidate.controls.some((control: RegistryControl): boolean => control.controlKind === 'css' && control.valueType === 'color') && Object.keys(candidate.variantSelectors ?? {}).length > 0)
  const targetId: Ref<string> = ref('button.primary')
  const variantId: Ref<string> = ref('primary')
  const stateId: Ref<string> = ref('default')
  const controlId: Ref<string> = ref('color')
  const scope: Ref<ThemeScope> = ref('variant')
  const resetKey: Ref<number> = ref(0)
  const entry: ComputedRef<RegistryEntry> = computed((): RegistryEntry => entries.find((candidate: RegistryEntry): boolean => candidate.id === targetId.value) ?? entries[0]!)
  const variants: ComputedRef<readonly string[]> = computed((): readonly string[] => entry.value.variants.filter((id: string): boolean => Boolean(entry.value.variantSelectors?.[id])))
  const states: ComputedRef<readonly string[]> = computed((): readonly string[] => entry.value.states.filter((id: string): boolean => entry.value.stateSelectors?.[id] !== undefined))
  const controls: ComputedRef<readonly RegistryControl[]> = computed((): readonly RegistryControl[] => entry.value.controls.filter((control: RegistryControl): boolean => control.valueType === 'color' && control.supportLevel === 'verified' && control.controlKind === 'css'))
  watch(targetId, (): void => {
    variantId.value = variants.value[0] ?? ''
    stateId.value = states.value[0] ?? ''
    controlId.value = controls.value.find((control: RegistryControl): boolean => control.id === 'color')?.id ?? controls.value[0]!.id
    if (!states.value.length && scope.value === 'state') scope.value = 'variant'
  })
  const request: ComputedRef<ResolveRequest> = computed((): ResolveRequest => ({
    targetId: entry.value.id, controlId: controlId.value, mode: mode.value,
    ...(scope.value !== 'global' ? { componentId: entry.value.family } : {}),
    ...(scope.value === 'variant' || scope.value === 'state' ? { variantId: variantId.value } : {}),
    ...(scope.value === 'state' ? { stateId: stateId.value } : {}),
  }))
  const resolution: ComputedRef<ResolveResult> = computed((): ResolveResult => store.resolve(request.value))
  const value: ComputedRef<string> = computed((): string => resolution.value.status === 'resolved' ? String(resolution.value.value) : '')
  const source: ComputedRef<string> = computed((): string => resolution.value.status === 'resolved' ? resolution.value.source : 'native default')
  const explicit: ComputedRef<boolean> = computed((): boolean => store.theme.overrides.some((override: Readonly<ThemeOverride>): boolean => override.targetId === request.value.targetId && override.controlId === request.value.controlId && override.scope === scope.value && override.componentId === request.value.componentId && override.variantId === request.value.variantId && override.stateId === request.value.stateId && (mode.value === 'dark' ? override.darkValue !== undefined : override.value !== undefined)))
  function setValue(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return
    const next: string = event.target.value
    if (isColorFieldValueValid(next, 'hex6')) store.setOverride({ ...request.value, scope: scope.value, value: next })
  }
  function reset(): void { store.resetOverride(request.value); resetKey.value += 1 }
  return { entries, targetId, variantId, stateId, scope, controlId, entry, controls, variants, states, request, value, explicit, source, resetKey, setValue, reset }
}
