import type { ComputedRef, Ref } from 'vue'
import type { ThemeLockInventoryEntry } from '@/models/theme-lock-inventory-entry.model'

export type ThemeValueLockState = {
  entry: ComputedRef<ThemeLockInventoryEntry | undefined>
  identity: ComputedRef<string>
  locked: ComputedRef<boolean>
  pending: Ref<boolean>
  announcement: Ref<string>
  toggle: () => Promise<void>
}
