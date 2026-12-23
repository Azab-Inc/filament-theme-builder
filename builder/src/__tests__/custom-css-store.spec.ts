import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { useThemeStore } from '@/stores/theme'
import { themeStateKey } from '@/utils/local-theme-storage'

describe('custom CSS store actions', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    vi.useRealTimers()
    setActivePinia(createPinia())
  })

  it('stores valid CSS and rejects invalid CSS without mutating the theme', (): void => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()

    expect(store.setCustomCss('  .fi-btn { color: red; }  ')).toEqual({ valid: true, value: '.fi-btn { color: red; }' })
    expect(store.theme.customCss).toBe('.fi-btn { color: red; }')

    expect(store.setCustomCss('@import "https://example.test/x.css";')).toMatchObject({ valid: false })
    expect(store.theme.customCss).toBe('.fi-btn { color: red; }')
  })

  it('does not create a history entry for an unchanged value', (): void => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setCustomCss('.fi-btn { color: red; }')
    const before: boolean = store.canUndo
    store.setCustomCss('.fi-btn { color: red; }')

    expect(before).toBe(true)
    store.undo()
    expect(store.theme.customCss).toBe('')
  })

  it('groups rapid custom CSS edits into one undoable edit and separates later edits', (): void => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000)
    const store: ReturnType<typeof useThemeStore> = useThemeStore()

    store.setCustomCss('.fi-btn { color: red; }')
    vi.setSystemTime(1_100)
    store.setCustomCss('.fi-btn { color: blue; }')
    store.undo()
    expect(store.theme.customCss).toBe('')

    store.redo()
    expect(store.theme.customCss).toBe('.fi-btn { color: blue; }')
    vi.setSystemTime(2_000)
    store.setCustomCss('.fi-btn { color: green; }')
    store.undo()
    expect(store.theme.customCss).toBe('.fi-btn { color: blue; }')
  })

  it('resets custom CSS and ignores a reset when already empty', (): void => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setCustomCss('.fi-btn { color: red; }')
    store.resetCustomCss()
    store.resetCustomCss()

    expect(store.theme.customCss).toBe('')
    store.undo()
    expect(store.theme.customCss).toBe('.fi-btn { color: red; }')
  })

  it('persists custom CSS in local schema-10 storage', (): void => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setCustomCss('.fi-btn { color: red; }')
    store.saveTheme()

    const saved: { schemaVersion: number; customCss: string } = JSON.parse(localStorage.getItem(themeStateKey(store.activeThemeId))!) as { schemaVersion: number; customCss: string }
    expect(saved.schemaVersion).toBe(11)
    expect(saved.customCss).toBe('.fi-btn { color: red; }')
  })
})
