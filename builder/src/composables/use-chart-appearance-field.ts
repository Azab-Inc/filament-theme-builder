import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { ChartAppearanceControl } from '@/models/chart-appearance-control.model'
import type { ThemeMode } from '@/models/foundations.model'
import type { ResolveRequest, ResolveResult, ThemeValue, ThemeOverride } from '@/models/theme.model'
import type { ChartAppearanceFieldModel } from '@/models/chart-appearance-field.model'
import type { RegistryControl } from '@/models/theme-registry.model'
import { chartRegistryControls } from '@/registry/chart-appearance-catalog'
import { useThemeStore } from '@/stores/theme'
import { isValidControlValue } from '@/utils/theme-validation-helpers'
import { semanticLockIdentity } from '@/utils/theme-lock-adapters'

export function useChartAppearanceField(control: ChartAppearanceControl, mode: Ref<ThemeMode>): ChartAppearanceFieldModel {
  const store: ReturnType<typeof useThemeStore> = useThemeStore()
  const request: ComputedRef<ResolveRequest> = computed((): ResolveRequest => ({ targetId: control.targetId, controlId: control.id, mode: mode.value }))
  const resolution: ComputedRef<ResolveResult> = computed((): ResolveResult => store.resolve(request.value))
  const value: ComputedRef<string> = computed((): string => resolution.value.status === 'resolved' ? String(resolution.value.value) : '')
  const identity: ComputedRef<string> = computed((): string => semanticLockIdentity({ ...request.value, scope: 'global' }, mode.value))
  const locked: ComputedRef<boolean> = computed((): boolean => store.theme.locks.entries.some((entry: { readonly identity: string }): boolean => entry.identity === identity.value))
  const explicit: ComputedRef<boolean> = computed((): boolean => store.theme.overrides.some((override: Readonly<ThemeOverride>): boolean => override.targetId === control.targetId && override.controlId === control.id && override.scope === 'global' && (mode.value === 'dark' ? override.darkValue !== undefined : override.value !== undefined)))
  const error: Ref<string> = ref('')
  const resetKey: Ref<number> = ref(0)
  watch([value, mode], (): void => { error.value = ''; resetKey.value += 1 })
  function setValue(event: Event): void {
    if (!(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) || locked.value) return
    const raw: string = event.target.value
    const next: ThemeValue = control.type === 'number' ? (raw.trim() === '' ? NaN : Number(raw)) : raw
    const definition: RegistryControl | undefined = chartRegistryControls(control.targetId)?.find((candidate: RegistryControl): boolean => candidate.id === control.id)
    if (!definition || !isValidControlValue(next, definition)) { error.value = control.type === 'number' ? `Enter a number from ${control.min} to ${control.max}.` : 'Choose a supported value.'; return }
    error.value = ''
    store.setOverride({ ...request.value, scope: 'global', value: next })
  }
  function reset(): void { store.resetOverride(request.value); error.value = ''; resetKey.value += 1 }
  return { request, value, identity, locked, explicit, error, resetKey, setValue, reset }
}
