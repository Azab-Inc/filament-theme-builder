import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HEAVY_APP_TEST_TIMEOUT } from './support/heavy-app-timeout'
import { createPinia, setActivePinia } from 'pinia'

import { useThemeStore } from '@/stores/theme'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { LocalThemeRecord } from '@/models/local-theme.model'
import type { ImportCommitResult } from '@/models/local-theme-import.model'
import { createDefaultThemeState } from '@/utils/foundation-defaults'
import { importFreshLocalTheme } from '@/utils/local-theme-import'
import { themeStateKey } from '@/utils/local-theme-storage'

const input: (operationId?: string, payloadDigest?: string) => { operationId: string; payloadDigest: string; name: string; state: ReturnType<typeof createDefaultThemeState> } = (operationId: string = 'a'.repeat(64), payloadDigest: string = 'b'.repeat(64)): { operationId: string; payloadDigest: string; name: string; state: ReturnType<typeof createDefaultThemeState> } => ({
  operationId, payloadDigest, name: 'Imported', state: createDefaultThemeState(),
})
const setup: () => ReturnType<typeof useThemeStore> = (): ReturnType<typeof useThemeStore> => { localStorage.clear(); sessionStorage.clear(); setActivePinia(createPinia()); return useThemeStore() }
beforeEach((): void => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('ftb-themes', '[]') })
afterEach((): void => { vi.restoreAllMocks() })

describe('fresh local theme import', (): void => {
  it('keeps lock metadata isolated across create, reopen, duplicate, and delete lifecycle transitions', { timeout: HEAVY_APP_TEST_TIMEOUT }, async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = setup()
    const originalId: string = store.activeThemeId
    expect((await store.lockFoundationValue('surfaces.page', 'light')).ok).toBe(true)
    expect(store.theme.locks.entries).toHaveLength(1)

    const created: LocalThemeRecord = store.createTheme()
    expect(store.activeThemeId).toBe(created.id)
    expect(store.theme.locks.entries).toEqual([])

    store.openTheme(originalId)
    expect(store.theme.locks.entries).toHaveLength(1)

    const duplicate: LocalThemeRecord = store.duplicateTheme(originalId)
    expect(store.activeThemeId).toBe(duplicate.id)
    expect(store.theme.locks.entries).toHaveLength(1)
    expect(store.unlockFoundationValue('surfaces.page', 'light').ok).toBe(true)

    store.openTheme(originalId)
    expect(store.theme.locks.entries).toHaveLength(1)
    store.openTheme(created.id)
    expect(store.theme.locks.entries).toEqual([])
    store.deleteTheme(created.id)
    expect(store.activeThemeId).toBe(originalId)
    expect(store.theme.locks.entries).toHaveLength(1)
  })

  it('preserves frozen values through a fresh import and a new store bootstrap', async (): Promise<void> => {
    const source: ReturnType<typeof useThemeStore> = setup()
    expect((await source.lockFoundationValue('surfaces.page', 'light')).ok).toBe(true)
    const importedState: ThemeStateCurrent = JSON.parse(JSON.stringify(source.theme)) as ThemeStateCurrent
    const result: ImportCommitResult = source.importFreshTheme({ ...input('e'.repeat(64)), state: importedState })
    expect(result.ok).toBe(true)
    expect(source.theme.locks.entries).toHaveLength(1)

    setActivePinia(createPinia())
    const restored: ReturnType<typeof useThemeStore> = useThemeStore()
    expect(restored.activeThemeId).toBe(`import-${'e'.repeat(64)}`)
    expect(restored.theme.locks.entries).toHaveLength(1)
    expect(restored.theme.locks.entries[0]?.value).toBe(importedState.locks.entries[0]?.value)
  })

  it('uses a deterministic record and retains one result on retry', (): void => {
    const first: ReturnType<typeof importFreshLocalTheme> = importFreshLocalTheme(localStorage, input(), (): number => 10)
    expect(first.ok).toBe(true)
    expect(importFreshLocalTheme(localStorage, input(), (): number => 20)).toEqual(first)
    expect(JSON.parse(localStorage.getItem('ftb-themes')!)).toHaveLength(1)
  })

  it('rejects a retry with a changed digest', (): void => {
    const first: ReturnType<typeof importFreshLocalTheme> = importFreshLocalTheme(localStorage, input(), (): number => 10)
    expect(first.ok).toBe(true)
    expect(importFreshLocalTheme(localStorage, input('a'.repeat(64), 'c'.repeat(64)), (): number => 20)).toMatchObject({ ok: false })
  })

  it('rejects a deterministic record collision without a marker', (): void => {
    localStorage.clear()
    localStorage.setItem(`ftb-theme:import-${input().operationId}`, '{}')
    expect(importFreshLocalTheme(localStorage, input(), (): number => 10)).toMatchObject({ ok: false, error: 'Import record ID collision' })
  })

  it('flushes pending active work before preparing a marker', (): void => {
    const store: ReturnType<typeof useThemeStore> = setup(); const original: typeof Storage.prototype.setItem = Storage.prototype.setItem
    store.setPrimaryColor('#0f766e')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string): void {
      if (key.startsWith('ftb-theme:')) throw new Error('quota')
      return original.call(this, key, value)
    })
    expect(store.importFreshTheme(input()).ok).toBe(false)
    expect(localStorage.getItem(`ftb-theme-import:${input().operationId}`)).toBeNull()
  })

  it('validates import identity and state before flushing pending active work', (): void => {
    const store: ReturnType<typeof useThemeStore> = setup()
    const activeId: string = store.activeThemeId
    const persisted: string | null = localStorage.getItem(themeStateKey(activeId))
    store.setPrimaryColor('#0f766e')
    const invalid: ReturnType<typeof input> = { ...input(), operationId: 'invalid', state: createDefaultThemeState() }
    expect(store.importFreshTheme(invalid as never)).toMatchObject({ ok: false })
    expect(localStorage.getItem(themeStateKey(activeId))).toBe(persisted)
    expect(localStorage.getItem(`ftb-theme-import:${input().operationId}`)).toBeNull()
  })

  it('recovers a prepared operation after a state-write crash', (): void => {
    const store: ReturnType<typeof useThemeStore> = setup(); const original: typeof Storage.prototype.setItem = Storage.prototype.setItem; let crashed: boolean = false
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string): void {
      original.call(this, key, value)
      if (!crashed && key === themeStateKey(`import-${input().operationId}`)) { crashed = true; throw new Error('crash') }
    })
    expect(store.importFreshTheme(input()).ok).toBe(false)
    vi.restoreAllMocks(); setActivePinia(createPinia()); const restored: ReturnType<typeof useThemeStore> = useThemeStore()
    expect(restored.importFreshTheme(input())).toMatchObject({ ok: true, record: { id: `import-${input().operationId}` } })
    expect(restored.themes.filter((theme: ReturnType<typeof useThemeStore>['themes'][number]): boolean => theme.id === `import-${input().operationId}`)).toHaveLength(1)
  })

  it('keeps the old pointer and indexed records when publication fails', (): void => {
    const store: ReturnType<typeof useThemeStore> = setup(); const oldId: string = store.activeThemeId; const original: typeof Storage.prototype.setItem = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string): void {
      if (key === 'ftb-themes') throw new Error('index denied')
      return original.call(this, key, value)
    })
    expect(store.importFreshTheme(input()).ok).toBe(false)
    expect(localStorage.getItem('ftb-theme-active')).toBe(oldId)
    expect(JSON.parse(localStorage.getItem('ftb-themes')!)).toHaveLength(1)
    expect(localStorage.getItem(themeStateKey(oldId))).not.toBeNull()
  })

  it.each(['ftb-theme-import:', 'ftb-theme:', 'ftb-theme-history:', 'ftb-themes', 'ftb-theme-active'])('recovers after a crash at %s', (prefix: string): void => {
    const store: ReturnType<typeof useThemeStore> = setup(); const operation: ReturnType<typeof input> = input('d'.repeat(64)); const original: typeof Storage.prototype.setItem = Storage.prototype.setItem; let crashed: boolean = false
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string): void {
      original.call(this, key, value)
      if (!crashed && (key === prefix || key.startsWith(prefix))) { crashed = true; throw new Error('crash') }
    })
    expect(store.importFreshTheme(operation).ok).toBe(false); vi.restoreAllMocks()
    expect(store.importFreshTheme(operation)).toMatchObject({ ok: true, record: { id: `import-${operation.operationId}` } })
  })
})
