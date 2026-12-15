import type { ThemePresetId } from '@/models/theme-preset-id.model'
import type { ThemeStateCurrent } from '@/models/theme.model'

export type ThemePreset = {
  id: ThemePresetId
  name: string
  description: string
  create: () => ThemeStateCurrent
}
