import type { ThemePreset } from '@/models/theme-preset.model'
import type { ThemePresetId } from '@/models/theme-preset-id.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { createThemeFromPreset } from '@/utils/theme-preset-patch'
import { THEME_PRESET_PATCHES } from '@/utils/theme-preset-patches'

export const THEME_PRESET_IDS: readonly ThemePresetId[] = [
  'default',
  'minimal',
  'soft',
  'sharp',
  'corporate',
  'midnight',
  'colorful',
  'compact',
]

const PRESET_METADATA: Record<ThemePresetId, { name: string; description: string }> = {
  default: { name: 'Default', description: 'Stock Filament theme.' },
  minimal: { name: 'Minimal', description: 'Flat neutral surfaces with crisp edges.' },
  soft: { name: 'Soft', description: 'Warm rose accents with rounded, gentle surfaces.' },
  sharp: { name: 'Sharp', description: 'High-contrast teal with square borders.' },
  corporate: { name: 'Corporate', description: 'Trustworthy blue with a compact radius.' },
  midnight: { name: 'Midnight', description: 'Deep indigo dark surfaces with a bright accent.' },
  colorful: { name: 'Colorful', description: 'Vivid fuchsia primary across generated palettes.' },
  compact: { name: 'Compact', description: 'Tighter spacing and controls for dense panels.' },
}

export function createThemePresetCatalog(): ThemePreset[] {
  return THEME_PRESET_IDS.map((id: ThemePresetId): ThemePreset => ({
    id,
    name: PRESET_METADATA[id].name,
    description: PRESET_METADATA[id].description,
    create: (): ThemeStateCurrent => createThemeFromPreset(THEME_PRESET_PATCHES[id]),
  }))
}

export function findThemePreset(id: ThemePresetId): ThemePreset {
  const preset: ThemePreset | undefined = createThemePresetCatalog().find(
    (entry: ThemePreset): boolean => entry.id === id,
  )
  if (!preset) throw new Error(`Unknown theme preset: ${id}`)
  return preset
}
