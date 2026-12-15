import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ThemeStateCurrent } from '@/models/theme.model'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { themeHistoryKey, themeStateKey } from '@/utils/local-theme-storage'
import {
  bootThemeStore,
  presetState,
  snapshotTheme,
  type ThemePresetTestStore,
} from './support/theme-preset-helpers'

beforeEach((): void => {
  localStorage.clear()
  sessionStorage.clear()
  vi.useRealTimers()
})

afterEach((): void => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('theme preset persistence and safety', (): void => {
  it('autosaves the applied preset and restores it on reload', (): void => {
    vi.useFakeTimers()
    const store: ThemePresetTestStore = bootThemeStore()
    store.applyThemePreset('midnight')
    const expected: ThemeStateCurrent = presetState('midnight')
    vi.advanceTimersByTime(300)
    expect(JSON.parse(localStorage.getItem(themeStateKey(store.activeThemeId))!)).toEqual(expected)
    expect(JSON.parse(localStorage.getItem(themeHistoryKey(store.activeThemeId))!)).toMatchObject({
      snapshots: [createDefaultCurrentThemeState(), expected],
      cursor: 1,
    })
    store.$dispose()
    expect(snapshotTheme(bootThemeStore().theme)).toEqual(expected)
  })

  it('preserves locks and reports the skipped locked identity', async (): Promise<void> => {
    const store: ThemePresetTestStore = bootThemeStore()
    expect((await store.lockFoundationValue('surfaces.page', 'light')).ok).toBe(true)
    const frozen: string = store.theme.foundations.surfaces.page.light
    const result: ReturnType<ThemePresetTestStore['applyThemePreset']> =
      store.applyThemePreset('midnight')
    expect(result.ok).toBe(true)
    expect(result.skipped).toContainEqual({
      identity: 'foundation.surfaces.page:light',
      reason: 'locked',
    })
    expect(result.applied.length).toBeGreaterThan(0)
    expect(
      store.theme.locks.entries.map(({ identity }: { identity: string }): string => identity),
    ).toContain('foundation.surfaces.page:light')
    expect(store.theme.foundations.surfaces.page.light).toBe(frozen)
  })

  it('applies cleanly over an active mode link', (): void => {
    const store: ThemePresetTestStore = bootThemeStore()
    expect(
      store.linkModeTarget({ kind: 'foundation', path: 'surfaces.card' }, 'light', 'replace').ok,
    ).toBe(true)
    expect(Object.keys(store.theme.modeLinks)).not.toHaveLength(0)
    const result: ReturnType<ThemePresetTestStore['applyThemePreset']> =
      store.applyThemePreset('soft')
    expect(result.ok).toBe(true)
    expect(store.theme.modeLinks).toEqual({})
    expect(store.theme.foundations.surfaces.card).toEqual(
      presetState('soft').foundations.surfaces.card,
    )
  })

  it('detects modified work by comparing against the stock default', (): void => {
    const store: ThemePresetTestStore = bootThemeStore()
    expect(store.hasModifiedWork()).toBe(false)
    store.setFoundation('surfaces.page.light', '#010203')
    expect(store.hasModifiedWork()).toBe(true)
    store.applyThemePreset('default')
    expect(store.hasModifiedWork()).toBe(false)
    store.applyThemePreset('compact')
    expect(store.hasModifiedWork()).toBe(true)
  })
})
