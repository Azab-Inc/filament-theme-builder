import { createPinia, setActivePinia } from 'pinia'

import type { ThemePresetId } from '@/models/theme-preset-id.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { useThemeStore } from '@/stores/theme'
import { findThemePreset } from '@/utils/theme-preset-catalog'

export type ThemePresetTestStore = ReturnType<typeof useThemeStore>

export function snapshotTheme(value: unknown): ThemeStateCurrent {
  return JSON.parse(JSON.stringify(value)) as ThemeStateCurrent
}

export function bootThemeStore(): ThemePresetTestStore {
  setActivePinia(createPinia())
  return useThemeStore()
}

export function presetState(id: ThemePresetId): ThemeStateCurrent {
  return findThemePreset(id).create()
}
