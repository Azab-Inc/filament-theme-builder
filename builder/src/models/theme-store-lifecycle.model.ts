import type { ComputedRef, DeepReadonly, Ref } from 'vue'
import type { LocalThemeRecord } from '@/models/local-theme.model'
import type { FreshThemeImport, ImportCommitResult } from '@/models/local-theme-import.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeMutationResult } from '@/models/theme-mutation-result.model'
import type { useThemeRecovery } from '@/composables/use-theme-recovery'

export type ThemeStoreLifecycle = {
  theme: Readonly<Ref<DeepReadonly<ThemeStateCurrent>>>
  themes: Readonly<Ref<DeepReadonly<LocalThemeRecord[]>>>
  activeThemeId: Ref<string>
  activeThemeName: ComputedRef<string>
  storageError: ComputedRef<string | null>
  canUndo: ComputedRef<boolean>
  canRedo: ComputedRef<boolean>
  revision: ComputedRef<number>
  undo: () => void
  redo: () => void
  createTheme: () => LocalThemeRecord
  saveTheme: () => ReturnType<ReturnType<typeof import('@/composables/use-local-theme-persistence').useLocalThemePersistence>['flush']>
  openTheme: (id: string) => void
  renameTheme: ReturnType<typeof import('@/composables/use-local-theme-persistence').useLocalThemePersistence>['renameTheme']
  duplicateTheme: ReturnType<typeof import('@/composables/use-local-theme-persistence').useLocalThemePersistence>['duplicateTheme']
  deleteTheme: (id: string) => void
  importFreshTheme: (input: FreshThemeImport) => ImportCommitResult
  getThemeState: (id: string) => ThemeStateCurrent | null
  lastMutationResult: ComputedRef<ThemeMutationResult>
} & ReturnType<typeof useThemeRecovery>
