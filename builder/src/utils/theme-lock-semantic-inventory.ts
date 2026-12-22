import type { ThemeStateCurrent, ResolveRequest, ResolveResult } from '@/models/theme.model'
import type { FilamentRegistry } from '@/models/theme-registry.model'
import { toLegacyTheme } from '@/utils/theme-store-helpers'
import { resolveThemeValues } from '@/utils/theme-resolver'

export function resolveSemanticInventoryModes(state: ThemeStateCurrent, registry: FilamentRegistry, requests: readonly ResolveRequest[]): ReadonlyMap<ResolveRequest, ResolveResult> {
  const resolutions: Map<ResolveRequest, ResolveResult> = new Map()
  for (const mode of ['light', 'dark'] as const) {
    const selected: ResolveRequest[] = requests.filter((request: ResolveRequest): boolean => request.mode === mode)
    if (selected.length === 0) continue
    const snapshot: ReturnType<typeof toLegacyTheme> = toLegacyTheme(state)
    if (mode === 'dark') snapshot.colors.primary = state.foundations.palettes.primary.dark?.base ?? snapshot.colors.primary
    const results: ResolveResult[] = resolveThemeValues(snapshot, registry, selected)
    selected.forEach((request: ResolveRequest, index: number): void => { resolutions.set(request, results[index]!) })
  }
  return resolutions
}
