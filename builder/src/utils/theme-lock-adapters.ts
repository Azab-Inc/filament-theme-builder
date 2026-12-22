import type { ThemeMode, FoundationState } from '@/models/foundations.model'
import type { ThemeStateCurrent, ThemeOverride, ThemeValue, ThemeScope, ResolveRequest } from '@/models/theme.model'
import type { ThemeLockValue } from '@/models/theme-lock-value.model'
import type { ThemeLockInventoryCategory } from '@/models/theme-lock-inventory-category.model'
import type { ThemeLockAdapterSnapshot } from '@/models/theme-lock-adapter-snapshot.model'
import type { ThemeLockAdapter } from '@/models/theme-lock-adapter.model'
import type { SemanticRequest } from '@/models/theme-lock-semantic-request.model'
import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { RegistryPaddingTarget } from '@/models/padding-registry.model'
import type { RawElementOverride } from '@/models/raw-overrides.model'
import type { PaddingRecord, PaddingContext, PaddingEdge } from '@/models/padding.model'
import type { BorderEdgeOverride, BorderEdge, BorderProperty } from '@/models/border-edge.model'
import type { PanelBrandingSetting } from '@/models/panel-branding.model'
import { canonicalJson } from '@/utils/canonical-json'
import { sha256Hex } from '@/utils/sha256'
import { resolveUserColorValue } from '@/utils/user-token-resolution'
import { setPath } from '@/utils/theme-store-helpers'
import { rebuildPalette, resolvePaletteShade, syncPalette } from '@/utils/theme-store-palettes'
import { resolvePadding } from '@/utils/padding-resolver'
import { resolveBorderEdge } from '@/utils/border-edge-resolver'
import { resolveThemeValue } from '@/utils/theme-resolver'
import { toLegacyTheme } from '@/utils/theme-store-helpers'
import { paddingContextIdentity, paddingRecordContext, samePaddingContext } from '@/utils/padding-identity'
import { borderEdgeIdentity } from '@/utils/border-edge-validation'

const adapters: Record<ThemeLockInventoryCategory, ThemeLockAdapter> = {
  foundation: { resolve: resolveFoundation, materialize: materializeFoundation },
  semantic: { resolve: resolveSemantic, materialize: materializeSemantic },
  raw: { resolve: resolveRaw, materialize: materializeRaw },
  'unique-id': { resolve: resolveUniqueId, materialize: materializeUniqueId },
  padding: { resolve: resolvePaddingLock, materialize: materializePadding },
  border: { resolve: resolveBorderLock, materialize: materializeBorder },
  icon: { resolve: resolveGeneric, materialize: materializeGeneric },
  branding: { resolve: resolveGeneric, materialize: materializeGeneric },
  runtime: { resolve: resolveRuntime, materialize: materializeGeneric },
}

export function resolveThemeLockSnapshot(state: ThemeStateCurrent, identity: string, registry: FilamentRegistry): ThemeLockAdapterSnapshot | null {
  const category: ThemeLockInventoryCategory | null = categoryFor(identity)
  if (!category) return null
  const { namespacePath, mode }: { namespacePath: string; mode: ThemeMode | 'shared' } = splitIdentity(identity)
  return adapters[category].resolve(state, namespacePath, mode, registry)
}

export function materializeThemeLock(state: ThemeStateCurrent, identity: string, value: ThemeLockValue, previous?: ThemeStateCurrent): boolean {
  const category: ThemeLockInventoryCategory | null = categoryFor(identity)
  if (!category) return false
  const { namespacePath, mode }: { namespacePath: string; mode: ThemeMode | 'shared' } = splitIdentity(identity)
  return adapters[category].materialize(state, namespacePath, mode, value, previous)
}

export function semanticLockRequest(identity: string): SemanticRequest | null {
  if (!identity.startsWith('theme.semantic.')) return null
  const { namespacePath, mode }: { namespacePath: string; mode: ThemeMode | 'shared' } = splitIdentity(identity)
  return mode === 'light' || mode === 'dark' ? semanticRequest(namespacePath, mode) : null
}

function categoryFor(identity: string): ThemeLockInventoryCategory | null {
  const prefix: string = identity.split('.')[0] ?? ''
  if (prefix === 'foundation') return 'foundation'
  if (!identity.startsWith('theme.')) return null
  const path: string = identity.slice(6)
  if (path.startsWith('semantic.')) return 'semantic'
  if (path.startsWith('raw.')) return 'raw'
  if (path.startsWith('uniqueElementIds.')) return 'unique-id'
  if (path.startsWith('padding.')) return 'padding'
  if (path.startsWith('border.')) return 'border'
  if (path.startsWith('icons.')) return 'icon'
  if (path.startsWith('branding.')) return 'branding'
  if (path.startsWith('customCss.')) return 'runtime'
  return null
}

function splitIdentity(identity: string): { namespacePath: string; mode: ThemeMode | 'shared' } {
  const separator: number = identity.lastIndexOf(':')
  return { namespacePath: identity.slice(0, separator).replace(/^foundation\./, '').replace(/^theme\./, ''), mode: identity.slice(separator + 1) as ThemeMode | 'shared' }
}

function resolveFoundation(state: ThemeStateCurrent, path: string, mode: ThemeMode | 'shared'): ThemeLockAdapterSnapshot | null {
  if (mode === 'shared' && /^palettes\.[^.]+\.shades\.\d+$/.test(path)) return snapshot(getPath(state.foundations, path), 'foundation.' + path)
  if (mode !== 'light' && mode !== 'dark') return snapshot(getPath(state.foundations, path), 'foundation.' + path)
  if (/^palettes\.(primary|success|warning|danger|info|gray)\.shades\.\d+$/.test(path)) {
    const parts: string[] = path.split('.')
    const palette: string = parts[1] ?? ''
    const shade: string = parts[3] ?? ''
    const value: string | undefined = resolvePaletteShade(state.foundations.palettes[palette as keyof typeof state.foundations.palettes], Number(shade) as keyof typeof state.foundations.palettes.primary.shades, mode)
    return snapshot(value, `foundation.${path}:${mode}`)
  }
  const paletteMatch: RegExpMatchArray | null = /^palettes\.(primary|success|warning|danger|info|gray)\.(base)$/.exec(path)
  if (paletteMatch && (mode === 'light' || mode === 'dark')) return snapshot(mode === 'dark' ? state.foundations.palettes[paletteMatch[1] as keyof typeof state.foundations.palettes].dark?.base ?? state.foundations.palettes[paletteMatch[1] as keyof typeof state.foundations.palettes].base : state.foundations.palettes[paletteMatch[1] as keyof typeof state.foundations.palettes].base, `foundation.${path}:${mode}`)
  if (path === 'surfaces.page' && (mode === 'light' || mode === 'dark')) { const pageValue: string = state.foundations.surfaces.page[mode]; const resolvedPage: string | null | undefined = resolveRegisteredColor(pageValue, state, mode); return resolvedPage === null ? null : snapshot(resolvedPage ?? pageValue, `foundation.${path}:${mode}`) }
  const parent: unknown = getPath(state.foundations, path)
  const raw: unknown = isRecord(parent) ? parent[mode] : parent
  const resolved: unknown = mode === 'light' || mode === 'dark' ? resolveFoundationValue(raw, state, mode) : raw
  if (resolved === null) return null
  return snapshot(resolved, `foundation.${path}:${mode}`)
}

function resolveSemantic(state: ThemeStateCurrent, path: string, mode: ThemeMode | 'shared', registry: FilamentRegistry): ThemeLockAdapterSnapshot | null {
  if (mode !== 'light' && mode !== 'dark') return null
  const request: SemanticRequest | null = semanticRequest(path, mode)
  if (!request) return null
  const legacyState: ReturnType<typeof toLegacyTheme> = toLegacyTheme(state)
  if (mode === 'dark') legacyState.colors.primary = state.foundations.palettes.primary.dark?.base ?? legacyState.colors.primary
  const resolveRequest: ResolveRequest = { targetId: request.targetId, controlId: request.controlId, ...(request.componentId === undefined ? {} : { componentId: request.componentId }), ...(request.variantId === undefined ? {} : { variantId: request.variantId }), ...(request.stateId === undefined ? {} : { stateId: request.stateId }), mode }
  const resolvedRequest: ReturnType<typeof resolveThemeValue> = resolveThemeValue(legacyState, registry, resolveRequest)
  const value: ThemeValue | undefined = resolvedRequest.status === 'resolved' ? resolvedRequest.value : undefined
  const resolved: ThemeLockValue | undefined = value === undefined || (mode !== 'light' && mode !== 'dark') ? undefined : resolveFoundationValue(value, state, mode)
  if (resolved === null) return null
  return snapshot(resolved, `semantic.${path}:${mode}`)
}

function resolveRaw(state: ThemeStateCurrent, path: string, mode: ThemeMode | 'shared', _registry: FilamentRegistry): ThemeLockAdapterSnapshot | null {
  const match: RegExpMatchArray | null = /^raw\.([a-f\d]{32})\.(.+)$/.exec(path)
  if (!match) return null
  const record: RawElementOverride | undefined = state.rawOverrides.find((candidate: RawElementOverride): boolean => rawDigest(candidate) === match[1])
  if (!record) return null
  const properties: Record<string, string> | undefined = mode === 'dark' ? record.darkProperties : record.properties
  const property: string = match[2] ?? ''
  const value: string | undefined = properties?.[property]
  const resolved: ThemeLockValue | undefined = value === undefined || (mode !== 'light' && mode !== 'dark') ? undefined : resolveFoundationValue(value, state, mode)
  if (resolved === null) return null
  return snapshot(resolved, `raw.${match[1]}.${property}:${mode}`)
}

function resolveUniqueId(state: ThemeStateCurrent, path: string): ThemeLockAdapterSnapshot | null { const id: string = path.slice('uniqueElementIds.'.length); const record: { id: string } | undefined = state.uniqueElementIds?.find((candidate: { id: string }): boolean => candidate.id === id); return record ? snapshot(record.id, path) : null }
function resolvePaddingLock(state: ThemeStateCurrent, path: string, _mode: ThemeMode | 'shared', registry: FilamentRegistry): ThemeLockAdapterSnapshot | null { const decoded: string[] = decodeSegment(path.slice('padding.'.length)).split('\u0000'); const edge: PaddingEdge = decoded.pop() as PaddingEdge; const context: PaddingContext | null = paddingContextFromParts(decoded); if (!context) return null; const target: RegistryPaddingTarget | undefined = paddingTargetForContext(registry, context); if (!target) return null; const resolved: ReturnType<typeof resolvePadding> = resolvePadding(state, registry, { targetId: target.id }); return snapshot(resolved.edges[edge]?.value, path) }

function paddingTargetForContext(registry: FilamentRegistry, context: PaddingContext): RegistryPaddingTarget | undefined {
  const targets: RegistryPaddingTarget[] = registry.entries.flatMap((entry: FilamentRegistry['entries'][number]): RegistryPaddingTarget[] => [...(entry.paddingTargets ?? [])]).filter((target: RegistryPaddingTarget): boolean => target.status === 'supported').sort((left: RegistryPaddingTarget, right: RegistryPaddingTarget): number => left.id.localeCompare(right.id))
  if (context.scope === 'global') return targets[0]
  if (context.scope === 'section') return targets.find((target: RegistryPaddingTarget): boolean => target.sectionId === context.sectionId)
  return targets.find((target: RegistryPaddingTarget): boolean => target.id === context.targetId)
}
function resolveBorderLock(state: ThemeStateCurrent, path: string, mode: ThemeMode | 'shared', registry: FilamentRegistry): ThemeLockAdapterSnapshot | null { if (mode !== 'light' && mode !== 'dark') return null; const record: BorderEdgeOverride | undefined = state.borderEdges.find((candidate: BorderEdgeOverride): boolean => encodeSegment(borderEdgeIdentity(candidate)) === path.slice('border.'.length)); if (!record) return null; const value: BorderEdgeOverride['value'] | null = resolveBorderEdge(state, registry, { targetId: record.targetId, componentId: record.componentId, variantId: record.variantId, stateId: record.stateId, mode }, record.edge, record.property).value; return snapshot(value, path) }
function resolveGeneric(state: ThemeStateCurrent, path: string, mode: ThemeMode | 'shared'): ThemeLockAdapterSnapshot | null { const value: unknown = getPath(state, path); return snapshot(mode === 'light' || mode === 'dark' ? (isRecord(value) ? value[mode] : undefined) : value, path) }
function resolveRuntime(state: ThemeStateCurrent, path: string, mode: ThemeMode | 'shared', _registry: FilamentRegistry): ThemeLockAdapterSnapshot | null { const value: unknown = getPath(state, path); if (typeof value !== 'string' && !isRecord(value)) return null; return resolveGeneric(state, path, mode) }

function materializeFoundation(state: ThemeStateCurrent, path: string, mode: ThemeMode | 'shared', value: ThemeLockValue): boolean {
  const shadeMatch: RegExpMatchArray | null = /^palettes\.(primary|success|warning|danger|info|gray)\.shades\.(50|100|200|300|400|500|600|700|800|900|950)$/.exec(path)
  if (shadeMatch && (mode === 'light' || mode === 'dark') && typeof value === 'string') {
    const palette: typeof state.foundations.palettes.primary = state.foundations.palettes[shadeMatch[1] as keyof typeof state.foundations.palettes]
    const shade: keyof typeof palette.overrides = Number(shadeMatch[2]) as keyof typeof palette.overrides
    if (mode === 'dark') palette.dark = { ...(palette.dark ?? {}), overrides: { ...(palette.dark?.overrides ?? {}), [shade]: value } }
    else palette.overrides[shade] = value
     rebuildPalette(palette, mode)
     markFoundationExplicit(state, `palettes.${shadeMatch[1]}.${mode === 'dark' ? 'dark.' : ''}overrides.${shade}`)
     return true
  }
  const baseMatch: RegExpMatchArray | null = /^palettes\.(primary|success|warning|danger|info|gray)\.base$/.exec(path)
  if (baseMatch && (mode === 'light' || mode === 'dark') && typeof value === 'string') {
    const palette: typeof state.foundations.palettes.primary = state.foundations.palettes[baseMatch[1] as keyof typeof state.foundations.palettes]
    if (mode === 'dark') palette.dark = { ...(palette.dark ?? {}), base: value }
    else palette.base = value
    rebuildPalette(palette, mode)
     if (mode === 'light' && baseMatch[1] === 'primary') syncPalette(state, path)
     markFoundationExplicit(state, `palettes.${baseMatch[1]}.${mode === 'dark' ? 'dark.' : ''}base`)
     return true
   }
  const explicitPath: string = mode === 'shared' ? path : `${path}.${mode}`
  const materialized: boolean = setPath(state.foundations as unknown as Record<string, unknown>, explicitPath, value)
   if (materialized && !explicitPath.startsWith('userTokens.')) markFoundationExplicit(state, explicitPath)
  return materialized
}
function markFoundationExplicit(state: ThemeStateCurrent, path: string): void { if (!state.foundations.explicitPaths.includes(path)) state.foundations.explicitPaths = [...state.foundations.explicitPaths, path].sort() }
function resolveRegisteredColor(value: string, state: ThemeStateCurrent, mode: ThemeMode): string | null | undefined {
  const variable: RegExpMatchArray | null = /^var\(--gray-(50|100|200|300|400|500|600|700|800|900|950)\)$/.exec(value)
  if (variable) return resolvePaletteShade(state.foundations.palettes.gray, Number(variable[1]) as keyof typeof state.foundations.palettes.gray.shades, mode)
  if (value.startsWith('user.')) return resolveUserColorValue(state.foundations.userTokens, value, mode)
  if (/^var\(--/.test(value)) return null
  return /^#[\da-f]{6,8}$/i.test(value) || value === 'transparent' ? value : undefined
}
function resolveFoundationValue(value: unknown, state: ThemeStateCurrent, mode: ThemeMode): ThemeLockValue | undefined { if (typeof value !== 'string') return isLockValue(value) ? value : undefined; const resolved: string | null | undefined = resolveRegisteredColor(value, state, mode); return resolved === undefined ? value : resolved }
function materializeSemantic(state: ThemeStateCurrent, path: string, mode: ThemeMode | 'shared', value: ThemeLockValue): boolean {
  const request: SemanticRequest | null = mode === 'light' || mode === 'dark' ? semanticRequest(path, mode) : null
  if (!request || !isThemeValue(value)) return false
  const existing: ThemeOverride | undefined = state.overrides.find((candidate: ThemeOverride): boolean => sameSemanticContext(candidate, request))
  if (existing) { if (mode === 'dark') existing.darkValue = value; else existing.value = value; return true }
  const created: ThemeOverride = { targetId: request.targetId, controlId: request.controlId, scope: request.scope, value: mode === 'light' ? value : undefined, darkValue: mode === 'dark' ? value : undefined, ...(request.componentId === undefined ? {} : { componentId: request.componentId }), ...(request.variantId === undefined ? {} : { variantId: request.variantId }), ...(request.stateId === undefined ? {} : { stateId: request.stateId }) }
  state.overrides.push(created)
  return true
}
function materializeRaw(state: ThemeStateCurrent, path: string, mode: ThemeMode | 'shared', value: ThemeLockValue, previous?: ThemeStateCurrent): boolean { const match: RegExpMatchArray | null = /^raw\.([a-f\d]{32})\.(.+)$/.exec(path); if (!match || mode === 'shared' || typeof value !== 'string') return false; const digest: string = match[1] ?? ''; const property: string = match[2] ?? ''; let record: RawElementOverride | undefined = state.rawOverrides.find((candidate: RawElementOverride): boolean => rawSelectorDigest(candidate.selector) === digest); if (!record && previous) { const trusted: RawElementOverride | undefined = previous.rawOverrides.find((candidate: RawElementOverride): boolean => rawSelectorDigest(candidate.selector) === digest); if (trusted) { record = JSON.parse(JSON.stringify(trusted)) as RawElementOverride; state.rawOverrides.push(record) } } if (!record) return false; const properties: Partial<Record<string, string>> = mode === 'dark' ? (record.darkProperties ??= {}) : record.properties; properties[property] = value; return true }
function materializePadding(state: ThemeStateCurrent, path: string, _mode: ThemeMode | 'shared', value: ThemeLockValue, previous?: ThemeStateCurrent): boolean { const decoded: string[] = decodeSegment(path.slice('padding.'.length)).split('\u0000'); const edge: PaddingEdge = decoded.pop() as PaddingEdge; const context: PaddingContext | null = paddingContextFromParts(decoded); if (!context || (typeof value !== 'string' && value !== 0 && value !== null)) return false; let record: PaddingRecord | undefined = state.padding.find((candidate: PaddingRecord): boolean => samePaddingContext(paddingRecordContext(candidate), context)); if (!record && previous) { const trusted: PaddingRecord | undefined = previous.padding.find((candidate: PaddingRecord): boolean => samePaddingContext(paddingRecordContext(candidate), context)); if (trusted) { record = JSON.parse(JSON.stringify(trusted)) as PaddingRecord; state.padding.push(record) } } if (!record && value === null) return true; if (!record) { record = { ...context, edges: {} } as PaddingRecord; state.padding.push(record) } if (value === null) delete record.edges[edge]; else record.edges[edge] = value; return true }
function materializeBorder(state: ThemeStateCurrent, path: string, mode: ThemeMode | 'shared', value: ThemeLockValue, previous?: ThemeStateCurrent): boolean { const encoded: string = path.slice('border.'.length); let record: BorderEdgeOverride | undefined = state.borderEdges.find((candidate: BorderEdgeOverride): boolean => encodeSegment(borderEdgeIdentity(candidate)) === encoded); if (!record && previous) { const trusted: BorderEdgeOverride | undefined = previous.borderEdges.find((candidate: BorderEdgeOverride): boolean => encodeSegment(borderEdgeIdentity(candidate)) === encoded); if (trusted) { record = JSON.parse(JSON.stringify(trusted)) as BorderEdgeOverride; state.borderEdges.push(record) } } if (!record || !isThemeValue(value) || mode === 'shared') return false; if (mode === 'dark') record.darkValue = value; else record.value = value; return true }
function materializeUniqueId(state: ThemeStateCurrent, path: string, _mode: ThemeMode | 'shared', _value: ThemeLockValue, previous?: ThemeStateCurrent): boolean { const id: string = path.slice('uniqueElementIds.'.length); if (state.uniqueElementIds?.some((candidate: { id: string }): boolean => candidate.id === id)) return true; const trusted: NonNullable<ThemeStateCurrent['uniqueElementIds']>[number] | undefined = previous?.uniqueElementIds?.find((candidate: { id: string }): boolean => candidate.id === id); if (!trusted) return false; state.uniqueElementIds = [...(state.uniqueElementIds ?? []), JSON.parse(JSON.stringify(trusted)) as typeof trusted]; return true }
function materializeGeneric(state: ThemeStateCurrent, path: string, mode: ThemeMode | 'shared', value: ThemeLockValue): boolean {
  const clonedValue: ThemeLockValue = JSON.parse(JSON.stringify(value)) as ThemeLockValue
  const materialized: boolean = path.startsWith('branding.') && mode === 'shared'
    ? setBrandingValue(state, path.slice('branding.'.length), clonedValue)
    : setPath(state as unknown as Record<string, unknown>, mode === 'shared' ? path : `${path}.${mode}`, clonedValue)
  if (materialized && path.startsWith('branding.') && path !== 'branding.explicitSettings') {
    const setting: string = path.slice('branding.'.length)
    if (!state.branding.explicitSettings.includes(setting as PanelBrandingSetting)) state.branding.explicitSettings = [...state.branding.explicitSettings, setting as PanelBrandingSetting]
  }
  return materialized
}
function setBrandingValue(state: ThemeStateCurrent, key: string, value: ThemeLockValue): boolean { if (!(key in state.branding)) return false; (state.branding as unknown as Record<string, unknown>)[key] = value; return true }

export function semanticLockIdentity(request: SemanticRequest, mode: ThemeMode): string { return `theme.semantic.${[request.targetId, request.controlId, request.scope, request.componentId ?? '', request.variantId ?? '', request.stateId ?? ''].map(encodeSegment).join('.')}:${mode}` }
export function paddingLockIdentity(record: PaddingRecord, edge: string): string { return `theme.padding.${encodeSegment(`${paddingContextIdentity(paddingRecordContext(record))}\u0000${edge}`)}:shared` }
export function borderLockIdentity(record: BorderEdgeOverride, mode: ThemeMode): string { return `theme.border.${encodeSegment(borderEdgeIdentity(record))}:${mode}` }
function semanticRequest(path: string, mode: ThemeMode): SemanticRequest | null { const parts: string[] = path.split('.').slice(1).map(decodeSegment); if (parts.length !== 6) return null; const [targetId, controlId, scope, componentId, variantId, stateId]: string[] = parts; if (!targetId || !controlId || !scope || !['global', 'component', 'variant', 'state'].includes(scope)) return null; return { targetId, controlId, scope: scope as ThemeScope, mode, ...(componentId ? { componentId } : {}), ...(variantId ? { variantId } : {}), ...(stateId ? { stateId } : {}) } }
function sameSemanticContext(left: ThemeOverride, right: SemanticRequest & { scope: ThemeOverride['scope'] }): boolean { if (left.targetId !== right.targetId || left.controlId !== right.controlId || left.scope !== right.scope) return false; if (right.scope === 'global') return true; if (left.componentId !== right.componentId) return false; if (right.scope === 'component') return true; if (left.variantId !== right.variantId) return false; if (right.scope === 'variant') return true; return left.stateId === right.stateId }
function encodeSegment(value: string): string { return value.length === 0 ? '~' : encodeURIComponent(value).replace(/\./g, '%2E') }
function decodeSegment(value: string): string { return value === '~' ? '' : decodeURIComponent(value) }
function paddingContextFromParts(parts: string[]): PaddingContext | null { const scope: string | undefined = parts[0]; if (scope === 'global') return { scope: 'global' }; if (scope === 'section' && parts[1]) return { scope, sectionId: parts[1] }; if (scope === 'component' && parts[1]) return { scope, targetId: parts[1] }; if (scope === 'variant' && parts[1] && parts[2]) return { scope, targetId: parts[1], variantId: parts[2] }; if (scope === 'state' && parts[1] && parts[3]) return { scope, targetId: parts[1], ...(parts[2] ? { variantId: parts[2] } : {}), stateId: parts[3] }; return null }
export function rawSelectorDigest(selector: string): string { return sha256Hex(canonicalJson({ selector: selector.trim() })).slice(0, 32) }
function rawDigest(record: RawElementOverride): string { return rawSelectorDigest(record.selector) }
function snapshot(value: unknown, source: string): ThemeLockAdapterSnapshot | null { return isLockValue(value) ? { value, category: categoryFor(source.includes(':') ? source.slice(0, source.lastIndexOf(':')) : source) ?? 'foundation', source } : null }
function getPath(value: unknown, path: string): unknown { return path.split('.').reduce((current: unknown, key: string): unknown => current !== null && typeof current === 'object' ? (current as Record<string, unknown>)[key] : undefined, value) }
function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value) }
function isLockValue(value: unknown): value is ThemeLockValue { return value === null || typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value)) || Array.isArray(value) || isRecord(value) }
function isThemeValue(value: ThemeLockValue): value is string | number | boolean { return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' }
