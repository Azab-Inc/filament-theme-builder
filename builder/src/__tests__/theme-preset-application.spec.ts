import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { LocalThemeRecord } from '@/models/local-theme.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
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

describe('theme preset application', (): void => {
  it('keeps stock Filament as the first-visit theme', (): void => {
    const store: ThemePresetTestStore = bootThemeStore()
    expect(snapshotTheme(store.theme)).toEqual(createDefaultCurrentThemeState())
    expect(store.hasModifiedWork()).toBe(false)
  })

  it('replaces the active theme with the selected canonical preset', (): void => {
    const store: ThemePresetTestStore = bootThemeStore()
    store.setFoundation('surfaces.page.light', '#010203')
    store.setFoundation('radius', 'xl')
    const result: ReturnType<ThemePresetTestStore['applyThemePreset']> =
      store.applyThemePreset('minimal')
    expect(result.ok).toBe(true)
    expect(snapshotTheme(store.theme)).toEqual(presetState('minimal'))
    expect(store.theme.foundations.surfaces.page.light).not.toBe('#010203')
    expect(store.theme.foundations.radius).toBe('none')
  })

  it('supports undo and redo around a preset replacement', (): void => {
    const store: ThemePresetTestStore = bootThemeStore()
    store.applyThemePreset('soft')
    const applied: ThemeStateCurrent = presetState('soft')
    expect(snapshotTheme(store.theme)).toEqual(applied)
    expect(store.canUndo).toBe(true)
    store.undo()
    expect(snapshotTheme(store.theme)).toEqual(createDefaultCurrentThemeState())
    store.redo()
    expect(snapshotTheme(store.theme)).toEqual(applied)
  })

  it('isolates the preset replacement from other active-theme records', (): void => {
    const store: ThemePresetTestStore = bootThemeStore()
    const firstId: string = store.activeThemeId
    store.applyThemePreset('sharp')
    const second: LocalThemeRecord = store.createTheme()
    expect(store.activeThemeId).toBe(second.id)
    store.applyThemePreset('colorful')
    store.openTheme(firstId)
    expect(snapshotTheme(store.theme)).toEqual(presetState('sharp'))
  })
})
