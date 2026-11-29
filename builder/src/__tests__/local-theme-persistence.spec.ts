import { describe, expect, it, vi } from 'vitest'

import { useLocalThemePersistence } from '@/composables/use-local-theme-persistence'
import { createDefaultThemeState } from '@/utils/foundation-defaults'
import { themeHistoryKey, themeStateKey } from '@/utils/local-theme-storage'
import { cloneTheme } from '@/utils/theme-store-helpers'
import type { LocalThemeHistory, LocalThemeRecord } from '@/models/local-theme.model'

const makePersistence = (storage: Storage = window.localStorage) => {
  let now = 100
  const persistence = useLocalThemePersistence({ storage, initialState: createDefaultThemeState(), now: () => now++, schedule: setTimeout, cancel: clearTimeout })
  persistence.initialize()
  return persistence
}

const edit = (persistence: ReturnType<typeof makePersistence>, id: string, color: string) => {
  const state = cloneTheme(persistence.activeState.value)
  state.colors.primary = color
  state.foundations.palettes.primary.base = color
  const history: LocalThemeHistory = { snapshots: [cloneTheme(persistence.activeState.value), state], cursor: 1 }
  persistence.scheduleSave(id, state, history)
  return { state, history }
}

function memoryStorage(): Storage {
  const values: Map<string, string> = new Map<string, string>()
  return {
    get length(): number { return values.size },
    clear(): void { values.clear() },
    getItem(key: string): string | null { return values.get(key) ?? null },
    key(index: number): string | null { return [...values.keys()][index] ?? null },
    removeItem(key: string): void { values.delete(key) },
    setItem(key: string, value: string): void { values.set(key, value) },
  }
}

function makeTabPersistence(storage: Storage, tabStorage: Storage, seed: number): ReturnType<typeof useLocalThemePersistence> {
  let now: number = seed
  const persistence: ReturnType<typeof useLocalThemePersistence> = useLocalThemePersistence({ storage, tabStorage, initialState: createDefaultThemeState(), now: (): number => now++, schedule: setTimeout, cancel: clearTimeout })
  persistence.initialize()
  return persistence
}

describe('local theme persistence', () => {
  it('saves exactly once at 300ms with independent state and history keys', () => {
    vi.useFakeTimers(); localStorage.clear()
    const persistence = makePersistence(); const { state, history } = edit(persistence, persistence.activeThemeId.value, '#0f766e')
    vi.advanceTimersByTime(299); expect(localStorage.getItem(themeStateKey(persistence.activeThemeId.value))).not.toContain('#0f766e')
    vi.advanceTimersByTime(1)
    expect(JSON.parse(localStorage.getItem(themeStateKey(persistence.activeThemeId.value))!).colors.primary).toBe(state.colors.primary)
    expect(JSON.parse(localStorage.getItem(themeHistoryKey(persistence.activeThemeId.value))!).cursor).toBe(history.cursor)
  })

  it('keeps state and history independent for different theme IDs', () => {
    vi.useFakeTimers(); localStorage.clear()
    const persistence = makePersistence()
    const firstId = persistence.activeThemeId.value
    const first = edit(persistence, firstId, '#0f766e')
    const secondTheme = persistence.createTheme()
    persistence.switchTo(secondTheme.id)
    const second = edit(persistence, secondTheme.id, '#dc2626')
    vi.advanceTimersByTime(300)

    expect(JSON.parse(localStorage.getItem(themeStateKey(firstId))!).colors.primary).toBe(first.state.colors.primary)
    expect(JSON.parse(localStorage.getItem(themeHistoryKey(firstId))!).snapshots).toHaveLength(first.history.snapshots.length)
    expect(JSON.parse(localStorage.getItem(themeStateKey(secondTheme.id))!).colors.primary).toBe(second.state.colors.primary)
    expect(JSON.parse(localStorage.getItem(themeHistoryKey(secondTheme.id))!).snapshots).toHaveLength(second.history.snapshots.length)
  })

  it('keeps active theme selection tab-local while sharing saved records', (): void => {
    vi.useFakeTimers(); localStorage.clear()
    const tabA: Storage = memoryStorage(); const tabB: Storage = memoryStorage()
    const first: ReturnType<typeof useLocalThemePersistence> = makeTabPersistence(localStorage, tabA, 100)
    const second: ReturnType<typeof useLocalThemePersistence> = makeTabPersistence(localStorage, tabB, 200)
    const themeA: LocalThemeRecord = first.createTheme(); first.switchTo(themeA.id)
    const themeB: LocalThemeRecord = second.createTheme(); second.switchTo(themeB.id)
    const reloadedA: ReturnType<typeof useLocalThemePersistence> = makeTabPersistence(localStorage, tabA, 300)
    const reloadedB: ReturnType<typeof useLocalThemePersistence> = makeTabPersistence(localStorage, tabB, 400)
    expect(reloadedA.activeThemeId.value).toBe(themeA.id)
    expect(reloadedB.activeThemeId.value).toBe(themeB.id)
    const savedRecords: Array<{ id: string }> = JSON.parse(localStorage.getItem('ftb-themes')!) as Array<{ id: string }>
    expect(savedRecords.map(({ id }: { id: string }): string => id)).toEqual(expect.arrayContaining([themeA.id, themeB.id]))
  })

  it('falls back safely for an invalid or deleted tab pointer without changing the shared pointer', (): void => {
    vi.useFakeTimers(); localStorage.clear()
    const tab: Storage = memoryStorage()
    const persistence: ReturnType<typeof useLocalThemePersistence> = makeTabPersistence(localStorage, tab, 500)
    const firstId: string = persistence.activeThemeId.value
    const second: LocalThemeRecord = persistence.createTheme(); persistence.switchTo(second.id)
    tab.setItem('ftb-theme-active', 'missing')
    const invalidReload: ReturnType<typeof useLocalThemePersistence> = makeTabPersistence(localStorage, tab, 600)
    expect(invalidReload.activeThemeId.value).toBe(firstId)
    expect(tab.getItem('ftb-theme-active')).toBe(firstId)
    persistence.deleteTheme(second.id)
    tab.setItem('ftb-theme-active', second.id)
    const deletedReload: ReturnType<typeof useLocalThemePersistence> = makeTabPersistence(localStorage, tab, 700)
    expect(deletedReload.activeThemeId.value).toBe(firstId)
    expect(localStorage.getItem('ftb-theme-active')).toBe(firstId)
  })

  it('flushes before switching and never lets a stale callback cross IDs', () => {
    vi.useFakeTimers(); localStorage.clear(); const persistence = makePersistence(); const oldId = persistence.activeThemeId.value
    const created = persistence.createTheme(); const old = edit(persistence, oldId, '#0f766e')
    expect(persistence.switchTo(created.id)).toEqual({ ok: true }); expect(JSON.parse(localStorage.getItem(themeStateKey(oldId))!).colors.primary).toBe(old.state.colors.primary)
    edit(persistence, created.id, '#dc2626'); vi.advanceTimersByTime(299); persistence.switchTo(oldId); vi.advanceTimersByTime(1)
    expect(JSON.parse(localStorage.getItem(themeStateKey(created.id))!).colors.primary).toBe('#dc2626')
    expect(persistence.activeThemeId.value).toBe(oldId)
  })

  it('flushes and cancels pending work when deleting a theme', () => {
    vi.useFakeTimers(); localStorage.clear(); const persistence = makePersistence(); const id = persistence.createTheme().id
    const { state } = edit(persistence, id, '#0f766e'); expect(persistence.deleteTheme(id)).toEqual({ ok: true })
    vi.advanceTimersByTime(300); expect(localStorage.getItem(themeStateKey(id))).toBeNull(); expect(state.colors.primary).toBe('#0f766e')
  })

  it('exposes storage failures while keeping edits usable', () => {
    vi.useFakeTimers(); const base = window.localStorage; base.clear(); let denied = false
    const storage = new Proxy(base, { get(target, key) { if (key === 'setItem' && denied) return () => { throw new Error('quota') }; const value = Reflect.get(target, key, target); return typeof value === 'function' ? value.bind(target) : value } })
    const persistence = makePersistence(storage); denied = true; const { state } = edit(persistence, persistence.activeThemeId.value, '#0f766e')
    vi.advanceTimersByTime(300); expect(persistence.storageError.value).toContain('quota'); expect(persistence.activeState.value.colors.primary).not.toBe(state.colors.primary)
    persistence.activeState.value.colors.primary = '#dc2626'; expect(persistence.activeState.value.colors.primary).toBe('#dc2626')
  })
})
