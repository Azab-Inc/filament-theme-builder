import type { ThemeStateCurrent, ResolveRequest, ResolveResult, ThemeScope } from '@/models/theme.model'
import type { ThemeLockInventoryCategory } from '@/models/theme-lock-inventory-category.model'
import type { ThemeLockInventoryEntry } from '@/models/theme-lock-inventory-entry.model'
import type { ThemeLockMode } from '@/models/theme-lock-mode.model'
import type { ThemeLockValue } from '@/models/theme-lock-value.model'
import type { ThemeLockValueType } from '@/models/theme-lock-value-type.model'
import { PALETTE_NAMES, PALETTE_SHADES } from '@/models/foundations.model'
import type { FilamentRegistry, RegistryControl } from '@/models/theme-registry.model'
import type { RegistryPaddingTarget } from '@/models/padding-registry.model'
import type { RawElementOverride } from '@/models/raw-overrides.model'
import type { PaddingRecord, PaddingContext, PaddingEdge } from '@/models/padding.model'
import type { BorderEdgeOverride } from '@/models/border-edge.model'
import { paddingContextIdentity, paddingRecordContext } from '@/utils/padding-identity'
import { borderEdgeIdentity } from '@/utils/border-edge-validation'
import { rawSelectorDigest, semanticLockIdentity, paddingLockIdentity, borderLockIdentity } from '@/utils/theme-lock-adapters'
import { resolvePaletteShade } from '@/utils/theme-store-palettes'
import { resolvePadding } from '@/utils/padding-resolver'
import { resolveSemanticInventoryModes } from '@/utils/theme-lock-semantic-inventory'

const CATEGORY_ROOTS: ReadonlyArray<[string, ThemeLockInventoryCategory]> = [
  ['icons', 'icon'], ['branding', 'branding'], ['customCss', 'runtime'],
]

export function buildThemeLockInventory(state: ThemeStateCurrent, registry?: FilamentRegistry): ThemeLockInventoryEntry[] {
  const entries: ThemeLockInventoryEntry[] = []
  for (const [root, category] of CATEGORY_ROOTS) collect((state as unknown as Record<string, unknown>)[root], root, category, entries)
  add(state.branding.brandTypography, 'branding.brandTypography', 'branding', 'shared', state.branding, entries)
  addSemanticRecords(state, registry, entries)
  addRawRecords(state.rawOverrides, entries)
  addUniqueRecords(state.uniqueElementIds ?? [], entries)
  addPaddingRecords(state, registry, entries)
  addBorderRecords(state.borderEdges, entries)
  for (const key of Object.keys(state.foundations.surfaces) as Array<keyof typeof state.foundations.surfaces>) {
    add(resolveSurfaceValue(state, state.foundations.surfaces[key].light, 'light'), `foundations.surfaces.${key}`, 'foundation', 'light', state.foundations.surfaces, entries)
    add(resolveSurfaceValue(state, state.foundations.surfaces[key].dark, 'dark'), `foundations.surfaces.${key}`, 'foundation', 'dark', state.foundations.surfaces, entries)
  }
  collect(state.foundations.borders, 'foundations.borders', 'foundation', entries)
  collect(state.foundations.text, 'foundations.text', 'foundation', entries)
  for (const field of ['body', 'heading', 'mono'] as const) add(state.foundations.typography[field], `foundations.typography.${field}`, 'foundation', 'shared', state.foundations.typography, entries)
  add(state.foundations.density, 'foundations.density', 'foundation', 'shared', state.foundations, entries)
  add(state.foundations.radius, 'foundations.radius', 'foundation', 'shared', state.foundations, entries)
  add(state.foundations.borderWidth, 'foundations.borderWidth', 'foundation', 'shared', state.foundations, entries)
  add(state.foundations.shadow, 'foundations.shadow', 'foundation', 'shared', state.foundations, entries)
  for (const palette of PALETTE_NAMES) {
    const value: typeof state.foundations.palettes[typeof palette] = state.foundations.palettes[palette]
    add(value.base, `foundations.palettes.${palette}.base`, 'foundation', 'light', value, entries)
    for (const shade of PALETTE_SHADES) add(value.shades[shade], `foundations.palettes.${palette}.shades.${shade}`, 'foundation', 'light', value, entries)
    add(value.dark?.base ?? value.base, `foundations.palettes.${palette}.base`, 'foundation', 'dark', value, entries)
    for (const shade of PALETTE_SHADES) add(resolvePaletteShade(value, shade, 'dark'), `foundations.palettes.${palette}.shades.${shade}`, 'foundation', 'dark', value, entries)
  }
  for (const key of Object.keys(state.foundations.spacing).sort()) add(state.foundations.spacing[key], `foundations.spacing.${key}`, 'foundation', 'shared', state.foundations.spacing, entries)
  for (const token of Object.keys(state.foundations.userTokens?.colors ?? {}).sort()) collect(state.foundations.userTokens?.colors[token], `foundations.userTokens.colors.${token}`, 'foundation', entries)
  for (const token of Object.keys(state.foundations.userTokens?.palettes ?? {}).sort()) collect(state.foundations.userTokens?.palettes[token], `foundations.userTokens.palettes.${token}`, 'foundation', entries)
  // Registry metadata validates existing records; it does not manufacture lockable values.
  return deduplicate(entries)
}

function addSemanticRecords(state: ThemeStateCurrent, registry: FilamentRegistry | undefined, entries: ThemeLockInventoryEntry[]): void {
  if (!registry) return
  const tuples: Array<{ request: ResolveRequest; scope: ThemeScope; control: RegistryControl }> = []
  for (const entry of registry.entries) {
    for (const control of entry.controls) {
      const componentId: string = entry.id.split('.')[0] ?? entry.id
      const contexts: Array<{ scope: 'global' | 'component' | 'variant' | 'state'; componentId?: string; variantId?: string; stateId?: string }> = [{ scope: 'global' }, { scope: 'component', componentId }, ...entry.variants.flatMap((variant: string): Array<{ scope: 'variant' | 'state'; componentId: string; variantId: string; stateId?: string }> => [{ scope: 'variant', componentId, variantId: variant }, ...entry.states.map((stateId: string): { scope: 'state'; componentId: string; variantId: string; stateId: string } => ({ scope: 'state', componentId, variantId: variant, stateId }))])]
      for (const context of contexts) for (const mode of ['light', 'dark'] as const) {
        const scope: typeof context.scope = context.scope
        const resolveRequest: ResolveRequest = { targetId: entry.id, controlId: control.id, ...(context.componentId === undefined ? {} : { componentId: context.componentId }), ...(context.variantId === undefined ? {} : { variantId: context.variantId }), ...(context.stateId === undefined ? {} : { stateId: context.stateId }), mode }
        tuples.push({ request: resolveRequest, scope, control })
      }
    }
  }
  const resolutions: ReadonlyMap<ResolveRequest, ResolveResult> = resolveSemanticInventoryModes(state, registry, tuples.map((tuple: typeof tuples[number]): ResolveRequest => tuple.request))
  for (const { request, scope, control } of tuples) {
    const mode: 'light' | 'dark' = request.mode ?? 'light'
    const resolved: ResolveResult = resolutions.get(request)!
    const semanticIdentity: string = semanticLockIdentity({ ...request, scope }, mode)
    const semanticPath: string = semanticIdentity.slice('theme.'.length, semanticIdentity.lastIndexOf(':'))
    if (resolved.status === 'resolved') add(resolved.value, semanticPath, 'semantic', mode, control, entries)
    else addUnresolved(semanticIdentity, semanticPath, 'semantic', mode, entries)
  }
}

function addRawRecords(records: RawElementOverride[], entries: ThemeLockInventoryEntry[]): void {
  for (const record of records) {
    const digest: string = rawSelectorDigest(record.selector)
    for (const property of Object.keys(record.properties).sort()) add(record.properties[property as keyof typeof record.properties], `raw.${digest}.${property}`, 'raw', 'light', record, entries)
    for (const property of Object.keys(record.darkProperties ?? {}).sort()) add(record.darkProperties?.[property as keyof NonNullable<typeof record.darkProperties>], `raw.${digest}.${property}`, 'raw', 'dark', record, entries)
  }
}

function addUniqueRecords(records: Array<{ id: string }>, entries: ThemeLockInventoryEntry[]): void { for (const record of records) add(record.id, `uniqueElementIds.${record.id}`, 'unique-id', 'shared', record, entries) }
function addPaddingRecords(state: ThemeStateCurrent, registry: FilamentRegistry | undefined, entries: ThemeLockInventoryEntry[]): void {
  for (const record of state.padding) for (const edge of Object.keys(record.edges).sort()) addIdentity(record.edges[edge as keyof typeof record.edges], paddingLockIdentity(record, edge), 'padding', 'shared', record, entries)
  if (!registry) return
  const targets: readonly RegistryPaddingTarget[] = registry.entries.flatMap((entry: FilamentRegistry['entries'][number]): readonly RegistryPaddingTarget[] => entry.paddingTargets ?? []).filter((candidate: RegistryPaddingTarget): boolean => candidate.status === 'supported')
  for (const target of targets) {
    const resolved: ReturnType<typeof resolvePadding> = resolvePadding(state, registry, { targetId: target.id })
    const contexts: PaddingContext[] = [{ scope: 'global' }, { scope: 'section', sectionId: target.sectionId }, { scope: 'component', targetId: target.id }]
    for (const context of contexts) for (const edge of Object.keys(resolved.edges).sort() as PaddingEdge[]) addIdentity(resolved.edges[edge].value, paddingLockIdentity({ ...context, edges: {} } as PaddingRecord, edge), 'padding', 'shared', target, entries)
  }
}

function resolveSurfaceValue(state: ThemeStateCurrent, value: string, mode: 'light' | 'dark'): string {
  const match: RegExpMatchArray | null = /^var\(--gray-(50|100|200|300|400|500|600|700|800|900|950)\)$/.exec(value)
  if (!match) return value
  const palette: typeof state.foundations.palettes.gray = state.foundations.palettes.gray
  const shade: keyof typeof palette.shades = Number(match[1]) as keyof typeof palette.shades
  return mode === 'dark' ? palette.dark?.overrides?.[shade] ?? palette.dark?.shades?.[shade] ?? palette.shades[shade] ?? value : palette.shades[shade] ?? value
}
function addBorderRecords(records: BorderEdgeOverride[], entries: ThemeLockInventoryEntry[]): void {
  for (const record of records) {
    addIdentity(record.value, borderLockIdentity(record, 'light'), 'border', 'light', record, entries)
    addIdentity(record.darkValue ?? record.value, borderLockIdentity(record, 'dark'), 'border', 'dark', record, entries)
  }
}

function collect(value: unknown, path: string, category: ThemeLockInventoryCategory, entries: ThemeLockInventoryEntry[]): void {
  if (value === undefined) return
  if (isRecord(value)) {
    if (path.endsWith('.typography')) add(value, path, category, 'shared', value, entries)
    for (const key of Object.keys(value).sort()) {
      if (key === 'explicitPaths' || key === 'provenanceVersion' || key === 'explicitSettings' || (path === 'branding' && key === 'brandTypography')) continue
      const childPath: string = `${path}.${key}`
      const mode: ThemeLockMode = key === 'light' || key === 'dark' ? key : 'shared'
      collectWithMode(value[key], childPath, category, mode, value, entries)
    }
    return
  }
  if (Array.isArray(value)) { value.forEach((entry: unknown, index: number): void => collectWithMode(entry, `${path}.${index}`, category, 'shared', value, entries)); return }
  add(value, path, category, 'shared', value, entries)
}

function collectWithMode(value: unknown, path: string, category: ThemeLockInventoryCategory, mode: ThemeLockMode, parent: unknown, entries: ThemeLockInventoryEntry[]): void {
  if (isRecord(value)) {
    if (path.endsWith('.typography')) add(value, path, category, mode, parent, entries)
    if (path.endsWith('.typography')) return
    for (const key of Object.keys(value).sort()) collectWithMode(value[key], `${path}.${key}`, category, key === 'light' || key === 'dark' ? key : mode, value, entries)
  } else if (Array.isArray(value)) value.forEach((entry: unknown, index: number): void => collectWithMode(entry, `${path}.${index}`, category, mode, value, entries))
  else add(value, path, category, mode, parent, entries)
}

function add(value: unknown, path: string, category: ThemeLockInventoryCategory, mode: ThemeLockMode, source: unknown, entries: ThemeLockInventoryEntry[]): void {
  if (!isLockValue(value)) return
  let canonicalPath: string = path.startsWith('foundations.') ? path.slice('foundations.'.length) : path
  if ((mode === 'light' || mode === 'dark') && canonicalPath.endsWith(`.${mode}`)) canonicalPath = canonicalPath.slice(0, -(mode.length + 1))
  const namespace: string = category === 'foundation' ? 'foundation' : 'theme'
  addIdentity(value, `${namespace}.${canonicalPath}:${mode}`, category, mode, source, entries)
}

function addIdentity(value: unknown, identity: string, category: ThemeLockInventoryCategory, mode: ThemeLockMode, _source: unknown, entries: ThemeLockInventoryEntry[]): void {
  if (!isLockValue(value)) return
  const separator: number = identity.lastIndexOf(':')
  const path: string = identity.slice(identity.startsWith('theme.') ? 6 : identity.startsWith('foundation.') ? 11 : 0, separator > 0 ? separator : undefined)
  entries.push({ identity, path, mode, category, value, resolution: 'resolved', valueType: valueType(value), source: { kind: 'native', path } })
}

function addUnresolved(identity: string, path: string, category: ThemeLockInventoryCategory, mode: ThemeLockMode, entries: ThemeLockInventoryEntry[]): void {
  entries.push({ identity, path, mode, category, resolution: 'unresolved', source: { kind: 'native', path } })
}

function deduplicate(entries: ThemeLockInventoryEntry[]): ThemeLockInventoryEntry[] {
  const seen: Set<string> = new Set<string>()
  return entries.filter((entry: ThemeLockInventoryEntry): boolean => seen.has(entry.identity) ? false : (seen.add(entry.identity), true))
}

function valueType(value: ThemeLockValue): ThemeLockValueType {
  if (typeof value === 'number') return 'number'
  if (typeof value === 'boolean') return 'boolean'
  if (typeof value === 'string' && /^#[\da-f]{6,8}$/i.test(value)) return 'color'
  if (isRecord(value) || Array.isArray(value)) return 'composite'
  return 'string'
}

function isLockValue(value: unknown): value is ThemeLockValue { return value === null || typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)) || typeof value === 'boolean' || isRecord(value) || Array.isArray(value) }
function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value) }
