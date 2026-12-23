import type { ResolveRequest, ResolveResult, ThemeOverride, ThemeStateInput } from '@/models/theme.model'
import type { RegistryEntry } from '@/models/theme-registry.model'
import { SUPPORTED_PSEUDO_STATES } from '@/models/theme-registry.model'
import { createThemeRegistry } from '@/registry/theme-registry'
import { resolveThemeValues } from '@/utils/theme-resolver'

/** Materialize selected configuration through supported inheritance, never fabricate native-only styles. */
export function materializeThemeExport(theme: Readonly<ThemeStateInput>): ThemeStateInput {
  const result: ThemeStateInput = { ...structuredClone(theme), overrides: [] }
  const records: Map<string, ThemeOverride> = new Map(theme.overrides.map((record: ThemeOverride): [string, ThemeOverride] => [identity(record), { ...record }]))
  const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
  const candidates: Array<{ record: ThemeOverride; request: ResolveRequest }> = []
  for (const entry of registry.entries) for (const control of entry.controls) {
    if (!theme.overrides.some((record: ThemeOverride): boolean => record.targetId === entry.id && record.controlId === control.id)) continue
    if (control.controlKind === 'renderer' || control.controlKind === 'runtime-config' || control.supportLevel === 'unverified') continue
    const componentId: string = entry.id.split('.')[0] ?? entry.id
    const contexts: ThemeOverride[] = [
      { targetId: entry.id, controlId: control.id, scope: 'global' },
      { targetId: entry.id, controlId: control.id, scope: 'component', componentId },
      ...variantContexts(entry, control.id, componentId),
    ]
    for (const record of contexts) for (const mode of ['light', 'dark'] as const) {
      if (!configuredAncestor(theme.overrides, record, mode)) continue
      candidates.push({ record, request: { targetId: record.targetId, controlId: record.controlId, ...(record.componentId ? { componentId: record.componentId } : {}), ...(record.variantId ? { variantId: record.variantId } : {}), ...(record.stateId ? { stateId: record.stateId } : {}), mode } })
    }
  }
  const resolved: ResolveResult[] = resolveThemeValues(theme, registry, candidates.map((candidate: typeof candidates[number]): ResolveRequest => candidate.request))
  candidates.forEach((candidate: typeof candidates[number], index: number): void => {
    const value: ResolveResult = resolved[index]!
    if (value.status !== 'resolved') return
    const key: string = identity(candidate.record)
    const record: ThemeOverride = records.get(key) ?? { ...candidate.record }
    if (candidate.request.mode === 'dark') record.darkValue = value.value
    else record.value = value.value
    records.set(key, record)
  })
  result.overrides = [...records.values()]
  return result
}

function variantContexts(entry: RegistryEntry, controlId: string, componentId: string): ThemeOverride[] {
  return entry.variants.filter((variant: string): boolean => Boolean(entry.variantSelectors?.[variant])).flatMap((variantId: string): ThemeOverride[] => [
    { targetId: entry.id, controlId, scope: 'variant', componentId, variantId },
    ...entry.states.filter((stateId: string): boolean => (stateId === 'default' || (SUPPORTED_PSEUDO_STATES as readonly string[]).includes(stateId)) && entry.stateSelectors?.[stateId] !== undefined)
      .map((stateId: string): ThemeOverride => ({ targetId: entry.id, controlId, scope: 'state', componentId, variantId, stateId })),
  ])
}

function configuredAncestor(records: readonly ThemeOverride[], target: ThemeOverride, mode: 'light' | 'dark'): boolean {
  return records.some((record: ThemeOverride): boolean => {
    if (record.targetId !== target.targetId || record.controlId !== target.controlId || (mode === 'dark' ? record.darkValue ?? record.value : record.value) === undefined) return false
    if (record.scope === 'global') return true
    if (record.componentId !== target.componentId) return false
    if (record.scope === 'component') return true
    if (record.variantId !== target.variantId) return false
    return record.scope === 'variant' || (target.scope === 'state' && record.stateId === target.stateId)
  })
}

function identity(record: ThemeOverride): string {
  return JSON.stringify([record.targetId, record.controlId, record.scope, record.componentId ?? null, record.variantId ?? null, record.stateId ?? null])
}
