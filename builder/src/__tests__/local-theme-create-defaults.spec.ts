import { afterEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { migrateToCurrent } from '@/utils/theme-store-normalization'
import { themeHistoryKey, themeStateKey } from '@/utils/local-theme-storage'
import { createDirtyThemeState, expectValidDirtyTheme } from './fixtures/theme-create-defaults'
import { HEAVY_APP_TEST_TIMEOUT } from './support/heavy-app-timeout'

const startStore: () => ReturnType<typeof useThemeStore> = () => { setActivePinia(createPinia()); return useThemeStore() }
const savedState: (id: string) => unknown = (id: string): unknown => JSON.parse(localStorage.getItem(themeStateKey(id))!)
const savedHistory: (id: string) => unknown = (id: string): unknown => JSON.parse(localStorage.getItem(themeHistoryKey(id))!)
const expectCanonical: (state: unknown) => void = (state: unknown): void => {
  expect(state).toEqual(createDefaultCurrentThemeState())
  expect(state).toMatchObject({ customCss: '', foundations: { provenanceVersion: 1 } })
}

afterEach(() => { localStorage.clear(); sessionStorage.clear() })

describe('new local themes use canonical defaults', { timeout: HEAVY_APP_TEST_TIMEOUT }, () => {
  it('migrates an edited legacy theme, creates defaults, and recreates defaults after last deletion', () => {
    const original = createDirtyThemeState()
    const currentOriginal = migrateToCurrent(original)
    expectValidDirtyTheme(original)
    localStorage.setItem('ftb-theme', JSON.stringify(original))
    const store = startStore()
    const originalId = store.activeThemeId
    expect(store.theme).toEqual(currentOriginal)
    const created = store.createTheme()
    expectCanonical(store.theme)
    expect(savedState(created.id)).toEqual(createDefaultCurrentThemeState())
    expect(savedHistory(created.id)).toEqual({ snapshots: [createDefaultCurrentThemeState()], cursor: 0 })
    expect(savedState(originalId)).toEqual(currentOriginal)
    store.openTheme(originalId)
    expect(store.theme).toEqual(currentOriginal)
    store.deleteTheme(originalId)
    store.deleteTheme(created.id)
    const replacementId = store.activeThemeId
    expectCanonical(store.theme)
    expect(savedHistory(replacementId)).toEqual({ snapshots: [createDefaultCurrentThemeState()], cursor: 0 })
    expect(savedState(replacementId)).toEqual(createDefaultCurrentThemeState())
    expect(sessionStorage.getItem('ftb-theme-active')).toBe(replacementId)
    expect(JSON.parse(localStorage.getItem('ftb-themes')!).map(({ id }: { id: string }) => id)).toEqual([replacementId])
    for (const deletedId of [originalId, created.id]) {
      expect(localStorage.getItem(themeStateKey(deletedId))).toBeNull()
      expect(localStorage.getItem(themeHistoryKey(deletedId))).toBeNull()
    }
  })

  it('ignores stale legacy state after a real store reload with a valid collection', () => {
    const firstStore = startStore()
    const originalId = firstStore.activeThemeId
    const original = createDirtyThemeState()
    const currentOriginal = migrateToCurrent(original)
    expectValidDirtyTheme(original)
    localStorage.setItem(themeStateKey(originalId), JSON.stringify(original))
    localStorage.setItem(themeHistoryKey(originalId), JSON.stringify({ snapshots: [original], cursor: 0 }))
    localStorage.setItem('ftb-theme', JSON.stringify(original))
    firstStore.$dispose()
    const store = startStore()
    expect(store.activeThemeId).toBe(originalId)
    expect(store.theme).toEqual(currentOriginal)
    const created = store.createTheme()
    expectCanonical(store.theme)
    expect(savedState(created.id)).toEqual(createDefaultCurrentThemeState())
    expect(savedHistory(created.id)).toEqual({ snapshots: [createDefaultCurrentThemeState()], cursor: 0 })
    expect(savedState(originalId)).toEqual(currentOriginal)
    store.openTheme(originalId)
    expect(store.theme).toEqual(currentOriginal)
  })

  it('last-theme deletion writes only a canonical replacement and removes prior records', () => {
    const original = createDirtyThemeState()
    expectValidDirtyTheme(original)
    localStorage.setItem('ftb-theme', JSON.stringify(original))
    const store = startStore()
    const deletedId = store.activeThemeId
    store.deleteTheme(deletedId)
    const replacementId = store.activeThemeId
    expectCanonical(savedState(replacementId))
    expect(savedHistory(replacementId)).toEqual({ snapshots: [createDefaultCurrentThemeState()], cursor: 0 })
    expect(sessionStorage.getItem('ftb-theme-active')).toBe(replacementId)
    expect(JSON.parse(localStorage.getItem('ftb-themes')!).map(({ id }: { id: string }) => id)).toEqual([replacementId])
    expect(localStorage.getItem(themeStateKey(deletedId))).toBeNull()
    expect(localStorage.getItem(themeHistoryKey(deletedId))).toBeNull()
  })
})
