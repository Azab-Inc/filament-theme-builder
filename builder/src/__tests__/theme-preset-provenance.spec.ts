import { describe, expect, it } from 'vitest'

import type { FoundationState, PaletteState } from '@/models/foundations.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { createThemePresetCatalog } from '@/utils/theme-preset-catalog'

const MODE_COLLECTIONS: Array<'surfaces' | 'borders' | 'text'> = ['surfaces', 'borders', 'text']

function expectChangedProvenance(state: ThemeStateCurrent, stock: ThemeStateCurrent): void {
  const explicit: readonly string[] = state.foundations.explicitPaths
  for (const collection of MODE_COLLECTIONS) {
    const stockCollection: Record<string, { light: string; dark: string }> = stock.foundations[
      collection
    ] as Record<string, { light: string; dark: string }>
    for (const [name, pair] of Object.entries(state.foundations[collection])) {
      const stockPair: { light: string; dark: string } = stockCollection[name]!
      if (pair.light !== stockPair.light) expect(explicit).toContain(`${collection}.${name}.light`)
      if (pair.dark !== stockPair.dark) expect(explicit).toContain(`${collection}.${name}.dark`)
    }
  }
  for (const name of Object.keys(state.foundations.palettes) as Array<
    keyof FoundationState['palettes']
  >) {
    const palette: PaletteState = state.foundations.palettes[name]
    const stockPalette: PaletteState = stock.foundations.palettes[name]
    if (palette.base !== stockPalette.base) expect(explicit).toContain(`palettes.${name}.base`)
    if (palette.dark?.base !== stockPalette.dark?.base)
      expect(explicit).toContain(`palettes.${name}.dark.base`)
  }
  for (const key of Object.keys(state.foundations.spacing)) {
    if (state.foundations.spacing[key] !== stock.foundations.spacing[key])
      expect(explicit).toContain(`spacing.${key}`)
  }
  for (const key of ['density', 'radius', 'borderWidth', 'shadow'] as const) {
    if (state.foundations[key] !== stock.foundations[key]) expect(explicit).toContain(key)
  }
}

describe('theme preset mode values and provenance', (): void => {
  it('defines supported light and dark values for every preset', (): void => {
    for (const preset of createThemePresetCatalog()) {
      const state: ThemeStateCurrent = preset.create()
      for (const collection of MODE_COLLECTIONS) {
        for (const pair of Object.values(state.foundations[collection])) {
          expect(pair.light, preset.id).toEqual(expect.any(String))
          expect(pair.dark, preset.id).toEqual(expect.any(String))
        }
      }
    }
  })

  it('records explicit provenance for every changed foundation leaf', (): void => {
    const stock: ThemeStateCurrent = createDefaultCurrentThemeState()
    for (const preset of createThemePresetCatalog()) {
      expectChangedProvenance(preset.create(), stock)
    }
  })
})
