import type { ThemeMode, ResolvedFoundation } from '@/models/foundations.model'
import type { ThemeStoreContext } from '@/models/theme-store.model'
import { projectFoundations } from '@/utils/foundation-projection'
import { resolveFoundationForMode, resolveFoundationState } from '@/utils/foundation-mode-resolution'

export function useThemeProjection({ theme }: ThemeStoreContext) {
  function resolveFoundation(mode: ThemeMode): ResolvedFoundation {
    return resolveFoundationForMode(theme.value, mode)
  }

  return { resolveFoundation, previewFoundation: (mode: ThemeMode) => projectFoundations(resolveFoundationState(theme.value, mode), mode) }
}
