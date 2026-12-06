import type { PaletteName, PaletteState, PaletteShade } from '@/models/foundations.model'
import type { ThemeImportWarning } from '@/models/theme-import-warning.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { Palette } from '@/models/palette.model'
import type { PaletteOverrides } from '@/models/palette-overrides.model'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { applyPaletteOverrides, generatePalette } from '@/utils/palette-generator'

const MAX_IMPORT_WARNINGS: number = 16
const SCALAR_PATHS: readonly ['density' | 'radius' | 'borderWidth' | 'shadow', 'shared'][] = [
  ['density', 'shared'], ['radius', 'shared'], ['borderWidth', 'shared'], ['shadow', 'shared'],
]

export function themeImportWarnings(state: ThemeStateCurrent, sourceVersion: number): ThemeImportWarning[] {
  if (sourceVersion < 10) return []
  const defaults: ThemeStateCurrent = createDefaultCurrentThemeState()
  const warnings: ThemeImportWarning[] = []
  for (const [path, mode] of SCALAR_PATHS) {
    if (!state.foundations.explicitPaths.includes(path) && state.foundations[path] !== defaults.foundations[path]) {
      warnings.push({ code: 'missing-explicit-path', mode, path: `foundations.${path}`, message: `Imported ${path} is not explicitly persisted and may inherit its native default.` })
    }
  }
  for (const name of Object.keys(state.foundations.palettes) as PaletteName[]) {
    appendPaletteWarnings(warnings, name, state.foundations.palettes[name], 'light', state.foundations.explicitPaths)
    if (state.foundations.palettes[name].dark?.base) appendPaletteWarnings(warnings, name, state.foundations.palettes[name], 'dark', state.foundations.explicitPaths)
    if (warnings.length >= MAX_IMPORT_WARNINGS) break
  }
  return warnings.slice(0, MAX_IMPORT_WARNINGS)
}

function appendPaletteWarnings(warnings: ThemeImportWarning[], name: PaletteName, palette: PaletteState, mode: 'light' | 'dark', explicitPaths: readonly string[]): void {
  const source: PaletteState | undefined = mode === 'dark' ? palette.dark as PaletteState | undefined : palette
  if (!source || !source.base) return
  const generated: Palette = generatePalette(source.base)
  const expected: Palette = applyPaletteOverrides(generated, (source.overrides ?? {}) as PaletteOverrides)
  for (const shade of Object.keys(source.shades ?? {}) as unknown as PaletteShade[]) {
    const path: string = mode === 'dark' ? `palettes.${name}.dark.shades.${shade}` : `palettes.${name}.shades.${shade}`
    const overridePath: string = mode === 'dark' ? `palettes.${name}.dark.overrides.${shade}` : `palettes.${name}.overrides.${shade}`
    if (source.shades?.[shade] !== expected[shade] && !explicitPaths.includes(overridePath)) {
      warnings.push({ code: 'derived-palette-shade', mode, path: `foundations.${path}`, message: `Imported ${mode} ${name} palette shade ${shade} differs from its generated base and has no explicit override.` })
    }
    if (warnings.length >= MAX_IMPORT_WARNINGS) return
  }
}
