import type { PaletteName, PaletteState } from '@/models/foundations.model'
import type { ThemePresetPatch } from '@/models/theme-preset-patch.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { markExplicitPath } from '@/utils/foundation-provenance'
import { rebuildPalette } from '@/utils/theme-store-palettes'

export function createThemeFromPreset(patch: ThemePresetPatch): ThemeStateCurrent {
  const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
  applyThemePresetPatch(theme, patch)
  theme.foundations.explicitPaths.sort()
  return theme
}

export function applyThemePresetPatch(theme: ThemeStateCurrent, patch: ThemePresetPatch): void {
  applyPalettes(theme, patch)
  applyModeValues(theme, 'surfaces', patch.surfaces, theme.foundations.surfaces)
  applyModeValues(theme, 'borders', patch.borders, theme.foundations.borders)
  applyModeValues(theme, 'text', patch.text, theme.foundations.text)
  applySpacing(theme, patch)
  applyScalars(theme, patch)
}

function applyPalettes(theme: ThemeStateCurrent, patch: ThemePresetPatch): void {
  for (const name of Object.keys(patch.palettes ?? {}) as PaletteName[]) {
    const values: { base?: string; darkBase?: string } = patch.palettes![name]!
    const palette: PaletteState = theme.foundations.palettes[name]
    if (values.base !== undefined && values.base !== palette.base) {
      palette.base = values.base
      markExplicitPath(theme.foundations, `palettes.${name}.base`)
      if (name === 'primary') theme.colors.primary = values.base
      rebuildPalette(palette)
    }
    if (values.darkBase !== undefined && values.darkBase !== palette.dark?.base) {
      palette.dark = { ...(palette.dark ?? {}), base: values.darkBase }
      markExplicitPath(theme.foundations, `palettes.${name}.dark.base`)
      rebuildPalette(palette, 'dark')
    }
  }
}

function applyModeValues<T extends Record<string, { light: string; dark: string }>>(
  theme: ThemeStateCurrent,
  collection: string,
  values: Partial<T> | undefined,
  target: T,
): void {
  for (const name of Object.keys(values ?? {}) as Array<keyof T & string>) {
    const pair: { light: string; dark: string } = values![name]!
    const current: { light: string; dark: string } = target[name]!
    if (pair.light !== current.light) {
      current.light = pair.light
      markExplicitPath(theme.foundations, `${collection}.${name}.light`)
    }
    if (pair.dark !== current.dark) {
      current.dark = pair.dark
      markExplicitPath(theme.foundations, `${collection}.${name}.dark`)
    }
  }
}

function applySpacing(theme: ThemeStateCurrent, patch: ThemePresetPatch): void {
  for (const [key, value] of Object.entries(patch.spacing ?? {})) {
    const spacing: number | undefined = value
    if (spacing === undefined || theme.foundations.spacing[key] === spacing) continue
    theme.foundations.spacing[key] = spacing
    markExplicitPath(theme.foundations, `spacing.${key}`)
  }
}

function applyScalars(theme: ThemeStateCurrent, patch: ThemePresetPatch): void {
  if (patch.density !== undefined && theme.foundations.density !== patch.density) {
    theme.foundations.density = patch.density
    markExplicitPath(theme.foundations, 'density')
  }
  if (patch.radius !== undefined && theme.foundations.radius !== patch.radius) {
    theme.foundations.radius = patch.radius
    markExplicitPath(theme.foundations, 'radius')
  }
  if (patch.borderWidth !== undefined && theme.foundations.borderWidth !== patch.borderWidth) {
    theme.foundations.borderWidth = patch.borderWidth
    markExplicitPath(theme.foundations, 'borderWidth')
  }
  if (patch.shadow !== undefined && theme.foundations.shadow !== patch.shadow) {
    theme.foundations.shadow = patch.shadow
    markExplicitPath(theme.foundations, 'shadow')
  }
}
