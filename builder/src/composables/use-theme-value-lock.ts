import { computed, ref, toValue, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'
import { useThemeStore } from '@/stores/theme'
import { buildThemeLockInventory } from '@/utils/theme-lock-inventory'
import type { ThemeLockInventoryEntry } from '@/models/theme-lock-inventory-entry.model'
import type { ThemeLockOperationResult } from '@/models/theme-lock-operation-result.model'
import type { ThemeLockMode } from '@/models/theme-lock-mode.model'
import type { ThemeValueLockState } from '@/models/theme-value-lock-state.model'
import type { ThemeStateCurrent } from '@/models/theme.model'

export function useThemeValueLock(path: MaybeRefOrGetter<string>, mode: MaybeRefOrGetter<ThemeLockMode>, explicitIdentity?: MaybeRefOrGetter<string | undefined>): ThemeValueLockState {
  const store: ReturnType<typeof useThemeStore> = useThemeStore()
  const pending: Ref<boolean> = ref(false)
  const announcement: Ref<string> = ref('')
  const entry: ComputedRef<ThemeLockInventoryEntry | undefined> = computed((): ThemeLockInventoryEntry | undefined => { const currentPath: string = toValue(path); const currentMode: ThemeLockMode = toValue(mode); const currentIdentity: string | undefined = explicitIdentity === undefined ? undefined : toValue(explicitIdentity); return buildThemeLockInventory(store.theme as unknown as ThemeStateCurrent).find((candidate: ThemeLockInventoryEntry): boolean => currentIdentity !== undefined ? candidate.identity === currentIdentity : candidate.path === currentPath && candidate.mode === currentMode) })
  const identity: ComputedRef<string> = computed((): string => { const currentPath: string = toValue(path); const currentMode: ThemeLockMode = toValue(mode); return (explicitIdentity === undefined ? undefined : toValue(explicitIdentity)) ?? entry.value?.identity ?? `foundation.${currentPath}:${currentMode}` })
  const locked: ComputedRef<boolean> = computed((): boolean => store.theme.locks.entries.some((candidate: { identity: string }): boolean => candidate.identity === identity.value))

  async function toggle(): Promise<void> {
    if (pending.value) return
    pending.value = true
    const result: ThemeLockOperationResult = locked.value ? store.unlockValue(identity.value) : await store.lockValue(identity.value)
    pending.value = false
    const skipped: string = result.skipped.length ? ` Skipped: ${result.skipped.map(({ reason }: { reason: string }): string => reason).join(', ')}.` : ''
    announcement.value = result.ok ? `${locked.value ? 'Locked' : 'Unlocked'} ${identity.value}.` : `Could not update ${identity.value}.${skipped}`
  }

  return { entry, identity, locked, pending, announcement, toggle }
}
