import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { ResolveRequest, ResolveResult, ThemeOverride, ThemeState } from '@/models/theme.model'
import { validateResolveRequest, validateThemeOverride, validateThemeState } from '@/utils/theme-validation'
export { readPadding, resolvePadding } from '@/utils/padding-resolver'

export function resolveThemeValue(state: ThemeState, registry: FilamentRegistry, request: ResolveRequest): ResolveResult {
  return resolveThemeValues(state, registry, [request])[0]!
}

// Resolve one synchronous snapshot as a batch. Validation is never cached across
// mutations, and invalid requests retain precedence over invalid-state errors.
export function resolveThemeValues(state: ThemeState, registry: FilamentRegistry, requests: readonly ResolveRequest[]): ResolveResult[] {
  const validations: ReturnType<typeof validateResolveRequest>[] = requests.map((request: ResolveRequest): ReturnType<typeof validateResolveRequest> => validateResolveRequest(request, registry))
  const validation: ReturnType<typeof validateThemeState> | null = validations.some((result: ReturnType<typeof validateResolveRequest>): boolean => result.valid) ? validateThemeState(state, registry) : null
  const overrides: ThemeOverride[] = validation?.valid && 'overrides' in state && Array.isArray(state.overrides) ? state.overrides : []
  const validOverrides: ThemeOverride[] = overrides.filter((override: ThemeOverride): boolean => validateThemeOverride(override, registry).valid)
  return validations.map((requestValidation: ReturnType<typeof validateResolveRequest>): ResolveResult => {
    if (!requestValidation.valid) return { status: 'invalid-request', targetId: requestValidation.targetId, controlId: requestValidation.controlId, error: requestValidation.error }
    const validRequest: ResolveRequest = requestValidation.request
    if (!validation?.valid) return { status: 'invalid-state', targetId: validRequest.targetId, controlId: validRequest.controlId, error: validation?.invalidOverrides[0]?.error ?? 'Invalid theme state' }
    const entry: FilamentRegistry['entries'][number] = registry.entries.find(({ id }: FilamentRegistry['entries'][number]): boolean => id === validRequest.targetId)!
    const control: typeof entry.controls[number] = entry.controls.find(({ id }: typeof entry.controls[number]): boolean => id === validRequest.controlId)!

    for (const scope of ['state', 'variant', 'component', 'global'] as const) {
      const override: ThemeOverride | undefined = validOverrides.find((candidate: ThemeOverride): boolean => isApplicable(candidate, validRequest, scope))
      if (override) {
        const mode = validRequest.mode ?? 'light'
        const value = mode === 'dark' ? (override.darkValue ?? override.value) : override.value
        if (value !== undefined) return { status: 'resolved', value, source: scope }
      }
    }

    if (control.globalValue === 'primary') return { status: 'resolved', value: state.colors.primary, source: 'global' }
    if (control.defaultValue !== undefined) return { status: 'resolved', value: control.defaultValue, source: 'registry-default' }
    return unresolved(validRequest)
  })
}

function isApplicable(override: ThemeOverride, request: ResolveRequest, scope: ThemeOverride['scope']): boolean {
  if (override.targetId !== request.targetId || override.controlId !== request.controlId || override.scope !== scope) return false
  if (scope === 'global') return true
  if (override.componentId !== request.componentId) return false
  if (scope === 'component') return true
  if (override.variantId !== request.variantId) return false
  if (scope === 'variant') return true
  return override.stateId === request.stateId
}

function unresolved(request: ResolveRequest): ResolveResult {
  return { status: 'unresolved', targetId: request.targetId, controlId: request.controlId }
}
