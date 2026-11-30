import type { Ref } from 'vue'

import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeLockOperationResult } from '@/models/theme-lock-operation-result.model'
import type { ThemeMutationResult } from '@/models/theme-mutation-result.model'

export type ThemeStoreContext = {
  theme: Ref<ThemeStateCurrent>
  registry: FilamentRegistry
  commit?: (candidate: ThemeStateCurrent) => ThemeMutationResult | void
  commitLockMetadata?: (candidate: ThemeStateCurrent) => ThemeMutationResult | void
  publishMutationResult?: (result: ThemeMutationResult) => void
  lockFoundationValue?: (path: string, mode: import('@/models/foundations.model').ThemeMode) => Promise<ThemeLockOperationResult>
}
