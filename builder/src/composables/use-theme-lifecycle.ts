import { computed, readonly, ref, type ComputedRef, type Ref } from 'vue'
import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { ThemeStoreContext } from '@/models/theme-store.model'
import type { ThemeStoreLifecycle } from '@/models/theme-store-lifecycle.model'
import type { FreshThemeImport } from '@/models/local-theme-import.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { LocalThemeRecord, LocalThemeHistory, StorageOperationResult } from '@/models/local-theme.model'
import { useThemePersistence } from '@/composables/use-theme-persistence'
import { useLocalThemePersistence } from '@/composables/use-local-theme-persistence'
import { useThemeHistory } from '@/composables/use-theme-history'
import { themeStateRevision } from '@/utils/theme-state-revision'
import { readLocalThemeForRelay } from '@/utils/local-theme-read'
import { applyModeLinks } from '@/utils/apply-mode-links'
import { guardThemeMutation } from '@/utils/theme-locks'
import { useThemeRecovery } from '@/composables/use-theme-recovery'
import type { ThemeMutationResult } from '@/models/theme-mutation-result.model'

export function useThemeLifecycle(registry: FilamentRegistry, storageKey: string, recoveryStorageKey: string): ThemeStoreLifecycle & { context: ThemeStoreContext; guardedCommit: (candidate: ThemeStateCurrent) => ThemeMutationResult; guardedLockCommit: (candidate: ThemeStateCurrent) => ThemeMutationResult; publishMutationResult: (result: ThemeMutationResult) => void } {
  const persistence: ReturnType<typeof useThemePersistence> = useThemePersistence(storageKey, recoveryStorageKey)
  const restored: ThemeStateCurrent = persistence.restore()
  const localPersistence: ReturnType<typeof useLocalThemePersistence> = useLocalThemePersistence({
    storage: localStorage,
    initialState: restored,
    now: (): number => Date.now(),
    schedule: (callback: () => void, delay: number): ReturnType<typeof setTimeout> => window.setTimeout(callback, delay) as unknown as ReturnType<typeof setTimeout>,
    cancel: (handle: ReturnType<typeof setTimeout>): void => window.clearTimeout(handle as unknown as number),
  })
  localPersistence.initialize()
  const theme: ReturnType<typeof useLocalThemePersistence>['activeState'] = localPersistence.activeState
  const revision: ComputedRef<number> = computed((): number => themeStateRevision({ collection: localPersistence.themes.value, activeId: localPersistence.activeThemeId.value, activeState: localPersistence.activeState.value }))
  const lastMutation: Ref<ThemeMutationResult> = ref<ThemeMutationResult>({ ok: true, applied: [], skipped: [] })
  const commit: (candidate: ThemeStateCurrent) => ThemeMutationResult = (candidate: ThemeStateCurrent): ThemeMutationResult => { const guarded: ReturnType<typeof guardThemeMutation> = guardThemeMutation(theme.value, applyModeLinks(theme.value, candidate), registry, true); lastMutation.value = guarded.result; if (guarded.state && guarded.result.ok) theme.value = guarded.state; return guarded.result }
  const commitLockMetadata: (candidate: ThemeStateCurrent) => ThemeMutationResult = (candidate: ThemeStateCurrent): ThemeMutationResult => { const guarded: ReturnType<typeof guardThemeMutation> = guardThemeMutation(theme.value, applyModeLinks(theme.value, candidate), registry, false); lastMutation.value = guarded.result; if (guarded.state && guarded.result.ok) theme.value = guarded.state; return guarded.result }
  const context: ThemeStoreContext = { theme, registry, commit, commitLockMetadata, publishMutationResult: (result: ThemeMutationResult): void => { lastMutation.value = result } }
  const history: ReturnType<typeof useThemeHistory> = useThemeHistory(theme, persistence.serialize, storageKey, localPersistence.activeHistory.value, (state: ThemeStateCurrent, savedHistory: LocalThemeHistory): void => {
    localPersistence.scheduleSave(localPersistence.activeThemeId.value, state, savedHistory)
  }, commit)
  const recovery: ReturnType<typeof useThemeRecovery> = useThemeRecovery(theme, persistence, history.applyTheme)
  const openTheme: (id: string) => void = (id: string): void => {
    const result: StorageOperationResult = localPersistence.switchTo(id)
    if (result.ok) { history.replaceHistory(localPersistence.activeHistory.value); history.applyTheme(localPersistence.activeState.value) }
  }
  const duplicateTheme: (id: string) => LocalThemeRecord = (id: string): LocalThemeRecord => {
    const record: LocalThemeRecord = localPersistence.duplicateTheme(id)
    if (localPersistence.activeThemeId.value === record.id) { history.replaceHistory(localPersistence.activeHistory.value); history.applyTheme(localPersistence.activeState.value) }
    return record
  }
  const createTheme: () => LocalThemeRecord = (): LocalThemeRecord => {
    const record: LocalThemeRecord = localPersistence.createTheme()
    if (localPersistence.themes.value.some(({ id }: LocalThemeRecord): boolean => id === record.id)) openTheme(record.id)
    return record
  }
  const saveTheme: () => StorageOperationResult = (): StorageOperationResult => localPersistence.flush(localPersistence.activeThemeId.value)
  const deleteTheme: (id: string) => void = (id: string): void => {
    const wasActive: boolean = localPersistence.activeThemeId.value === id
    const result: StorageOperationResult = localPersistence.deleteTheme(id)
    if (wasActive && localPersistence.activeThemeId.value !== id) {
      history.replaceHistory(localPersistence.activeHistory.value); history.applyTheme(localPersistence.activeState.value)
    } else if (result.ok && wasActive) openTheme(localPersistence.activeThemeId.value)
  }
  const importFreshTheme: (input: FreshThemeImport) => ReturnType<typeof localPersistence.importFreshTheme> = (input: FreshThemeImport): ReturnType<typeof localPersistence.importFreshTheme> => {
    const result: ReturnType<typeof localPersistence.importFreshTheme> = localPersistence.importFreshTheme(input)
    if (result.ok) { history.replaceHistory(localPersistence.activeHistory.value); history.applyTheme(localPersistence.activeState.value) }
    return result
  }
  const getThemeState: (id: string) => ThemeStateCurrent | null = (id: string): ThemeStateCurrent | null => {
    if (!localPersistence.themes.value.some((record: LocalThemeRecord): boolean => record.id === id)) return null
    return readLocalThemeForRelay(localStorage, id, localPersistence.activeThemeId.value === id ? localPersistence.activeState.value : undefined)
  }
  return {
    context: { ...context, commit }, guardedCommit: commit, guardedLockCommit: commitLockMetadata, publishMutationResult: (result: ThemeMutationResult): void => { lastMutation.value = result }, lastMutationResult: computed((): ThemeMutationResult => lastMutation.value), theme: readonly(theme), themes: readonly(localPersistence.themes), activeThemeId: localPersistence.activeThemeId,
    activeThemeName: computed((): string => localPersistence.themes.value.find(({ id }: LocalThemeRecord): boolean => id === localPersistence.activeThemeId.value)?.name ?? ''),
    storageError: computed((): string | null => localPersistence.storageError.value), canUndo: history.canUndo, canRedo: history.canRedo,
    ...recovery, revision, undo: history.undo, redo: history.redo, createTheme, saveTheme, openTheme,
    renameTheme: localPersistence.renameTheme, duplicateTheme, deleteTheme, importFreshTheme, getThemeState,
  }
}
