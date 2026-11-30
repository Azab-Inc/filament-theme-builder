import type { ComputedRef, Ref } from 'vue'
import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeMutationResult } from '@/models/theme-mutation-result.model'

export type ThemeLockContext = {
  theme: Ref<ThemeStateCurrent>
  activeThemeId: Ref<string>
  revision: ComputedRef<number>
  registry: FilamentRegistry
  resetFoundation: (path: string) => void
  commit: (candidate: ThemeStateCurrent) => ThemeMutationResult | void
  commitLockMetadata: (candidate: ThemeStateCurrent) => ThemeMutationResult | void
  publishMutationResult?: (result: ThemeMutationResult) => void
}
