import type { ThemePresetId } from '@/models/theme-preset-id.model'
import type { ThemePresetPatch } from '@/models/theme-preset-patch.model'
import { THEME_PRESET_PATCHES_CORE } from '@/utils/theme-preset-patches-core'
import { THEME_PRESET_PATCHES_EXPRESSIVE } from '@/utils/theme-preset-patches-expressive'

export const THEME_PRESET_PATCHES: Record<ThemePresetId, ThemePresetPatch> = {
  ...THEME_PRESET_PATCHES_CORE,
  ...THEME_PRESET_PATCHES_EXPRESSIVE,
}
