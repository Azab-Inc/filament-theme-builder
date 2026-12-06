import { describe, expect, it } from 'vitest'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { themeImportWarnings } from '@/utils/theme-import-warnings'

describe('theme import warnings', (): void => {
  it('warns for canonical values that lack explicit provenance without changing the imported state', (): void => {
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    state.foundations.radius = 'sm'
    state.foundations.palettes.primary.shades[500] = '#010203'
    const before: ReturnType<typeof structuredClone> = structuredClone(state)

    const warnings: ReturnType<typeof themeImportWarnings> = themeImportWarnings(state, 10)

    expect(warnings).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: 'missing-explicit-path', mode: 'shared', path: 'foundations.radius' }),
      expect.objectContaining({ code: 'derived-palette-shade', mode: 'light', path: 'foundations.palettes.primary.shades.500' }),
    ]))
    expect(state).toEqual(before)
  })

  it('distinguishes dark warnings and ignores native legacy/default inheritance', (): void => {
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    state.foundations.palettes.primary.dark = { base: '#111111', shades: { 500: '#010203' }, overrides: {} }

    expect(themeImportWarnings(state, 10)).toEqual(expect.arrayContaining([
      expect.objectContaining({ mode: 'dark', path: 'foundations.palettes.primary.dark.shades.500' }),
    ]))
    expect(themeImportWarnings(createDefaultCurrentThemeState(), 10)).toEqual([])
    expect(themeImportWarnings(createDefaultCurrentThemeState(), 9)).toEqual([])
  })
})
