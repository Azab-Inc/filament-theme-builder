import type { ThemeStateCurrent } from '@/models/theme.model'
import { canonicalJson } from '@/utils/canonical-json'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'

export function hasModifiedWorkFromStock(theme: ThemeStateCurrent): boolean {
  return canonicalJson(theme) !== canonicalJson(createDefaultCurrentThemeState())
}
