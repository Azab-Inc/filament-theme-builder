import type { ThemePresetId } from '@/models/theme-preset-id.model'
import type { ThemeMutationResult } from '@/models/theme-mutation-result.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeStoreContext } from '@/models/theme-store.model'
import { hasModifiedWorkFromStock } from '@/utils/theme-modified-work'
import { findThemePreset } from '@/utils/theme-preset-catalog'

export function useThemePresetActions(context: ThemeStoreContext): {
  applyThemePreset: (id: ThemePresetId) => ThemeMutationResult
  hasModifiedWork: () => boolean
} {
  function applyThemePreset(id: ThemePresetId): ThemeMutationResult {
    const candidate: ThemeStateCurrent = findThemePreset(id).create()
    if (context.commit) {
      const result: ThemeMutationResult | void = context.commit(candidate)
      if (result) return result
    }
    context.theme.value = candidate
    return { ok: true, applied: [], skipped: [] }
  }

  function hasModifiedWork(): boolean {
    return hasModifiedWorkFromStock(context.theme.value)
  }

  return { applyThemePreset, hasModifiedWork }
}
