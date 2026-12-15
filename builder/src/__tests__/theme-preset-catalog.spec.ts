import { describe, expect, it } from 'vitest'

import type { ThemePreset } from '@/models/theme-preset.model'
import type { ThemePresetId } from '@/models/theme-preset-id.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { createThemeRegistry } from '@/registry/theme-registry'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { validateFoundationState } from '@/utils/foundation-validation'
import {
  createThemePresetCatalog,
  findThemePreset,
  THEME_PRESET_IDS,
} from '@/utils/theme-preset-catalog'
import { validateThemeState } from '@/utils/theme-validation'

const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
const DIRECTIONS: ThemePresetId[] = [
  'default',
  'minimal',
  'soft',
  'sharp',
  'corporate',
  'midnight',
  'colorful',
  'compact',
]

describe('theme preset catalog', (): void => {
  it('exposes the eight approved starter presets in direction order', (): void => {
    expect(THEME_PRESET_IDS).toEqual(DIRECTIONS)
    const catalog: ThemePreset[] = createThemePresetCatalog()
    expect(catalog).toHaveLength(8)
    expect(catalog.map((preset: ThemePreset): ThemePresetId => preset.id)).toEqual(DIRECTIONS)
  })

  it('keeps stock Filament as the first default preset', (): void => {
    expect(findThemePreset('default').create()).toEqual(createDefaultCurrentThemeState())
  })

  it('builds canonical schema-10 theme documents without custom CSS', (): void => {
    for (const preset of createThemePresetCatalog()) {
      const state: ThemeStateCurrent = preset.create()
      expect(state.schemaVersion).toBe(10)
      expect(state.customCss).toBe('')
      expect(state.foundations.explicitPaths).toEqual([...state.foundations.explicitPaths].sort())
      expect(validateFoundationState(state, registry), preset.id).toMatchObject({ valid: true })
      expect(validateThemeState(state, registry), preset.id).toMatchObject({ valid: true })
    }
  })

  it('builds distinct presets', (): void => {
    const serialized: Set<string> = new Set(
      createThemePresetCatalog().map((preset: ThemePreset): string =>
        JSON.stringify(preset.create()),
      ),
    )
    expect(serialized.size).toBe(DIRECTIONS.length)
  })

  it('returns fresh state that callers cannot mutate for later consumers', (): void => {
    const first: ThemeStateCurrent = findThemePreset('corporate').create()
    first.foundations.surfaces.page.light = '#010203'
    expect(findThemePreset('corporate').create().foundations.surfaces.page.light).not.toBe(
      '#010203',
    )
  })
})
