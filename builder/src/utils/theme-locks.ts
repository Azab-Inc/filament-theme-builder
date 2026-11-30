import type { ThemeMode, FoundationState } from '@/models/foundations.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { ThemeLockRecord } from '@/models/theme-lock-record.model'
import type { ThemeLockValue } from '@/models/theme-lock-value.model'
import { resolvePaletteShade } from '@/utils/theme-store-palettes'
import { materializeThemeLock, resolveThemeLockSnapshot } from '@/utils/theme-lock-adapters'
import { isExplicitPath } from '@/utils/foundation-provenance'
import { sha256Hex } from '@/utils/sha256'
import { canonicalJson } from '@/utils/canonical-json'
import { setPath } from '@/utils/theme-store-helpers'
import { rebuildPalette } from '@/utils/theme-store-palettes'
import { buildThemeLockInventory } from '@/utils/theme-lock-inventory'
import type { ThemeMutationResult } from '@/models/theme-mutation-result.model'
import type { ThemeMutationSkipReason } from '@/models/theme-mutation-skip-reason.model'
import type { ThemeMutationGuardResult } from '@/models/theme-mutation-guard-result.model'
import type { ThemeLockInventoryEntry } from '@/models/theme-lock-inventory-entry.model'
import { validateFoundationState } from '@/utils/foundation-validation'

export function foundationLockIdentity(path: string, mode: ThemeMode): string { return `foundation.${path}:${mode}` }

export function guardThemeMutation(previous: ThemeStateCurrent, candidate: ThemeStateCurrent, registry: FilamentRegistry, preserveMetadata: boolean): ThemeMutationGuardResult {
  const resolvedEntries: (entries: ThemeLockInventoryEntry[]) => Array<ThemeLockInventoryEntry & { value: ThemeLockValue }> = (entries: ThemeLockInventoryEntry[]): Array<ThemeLockInventoryEntry & { value: ThemeLockValue }> => entries.filter((entry: ThemeLockInventoryEntry): entry is ThemeLockInventoryEntry & { value: ThemeLockValue } => entry.resolution === 'resolved' && entry.value !== undefined)
  const previousEntries: Map<string, string> = new Map(resolvedEntries(buildThemeLockInventory(previous, registry)).map((entry: ThemeLockInventoryEntry & { value: ThemeLockValue }): [string, string] => [entry.identity, canonicalJson(entry.value)]))
  const candidateEntries: Map<string, string> = new Map(resolvedEntries(buildThemeLockInventory(candidate, registry)).map((entry: ThemeLockInventoryEntry & { value: ThemeLockValue }): [string, string] => [entry.identity, canonicalJson(entry.value)]))
  const locked: Map<string, ThemeLockRecord> = new Map(previous.locks.entries.map((entry: ThemeLockRecord): [string, ThemeLockRecord] => [entry.identity, entry]))
  const skipped: Array<{ identity: string; reason: ThemeMutationSkipReason }> = []
  for (const [identity, entry] of [...locked.entries()].sort(([left]: [string, ThemeLockRecord], [right]: [string, ThemeLockRecord]): number => left.localeCompare(right))) {
    const frozen: ThemeLockValue = entry.value
    const attempted: string | undefined = candidateEntries.get(identity)
    if (attempted !== undefined && attempted !== canonicalJson(frozen)) skipped.push({ identity, reason: 'locked' })
    if (attempted === undefined && previousEntries.has(identity)) skipped.push({ identity, reason: 'locked' })
  }
  const attempted: string[] = [...new Set([...previousEntries.keys(), ...candidateEntries.keys()])].filter((identity: string): boolean => candidateEntries.get(identity) !== previousEntries.get(identity)).sort()
  for (const identity of locked.keys()) {
    const shadeMatch: RegExpMatchArray | null = /^foundation\.palettes\.([^.]+)\.shades\.(\d+):(light|dark)$/.exec(identity)
    if (!shadeMatch) continue
    const baseIdentity: string = `foundation.palettes.${shadeMatch[1]}.base:${shadeMatch[3]}`
    if (attempted.includes(baseIdentity) && !skipped.some((entry: { identity: string }): boolean => entry.identity === identity)) skipped.push({ identity, reason: 'locked' })
  }
  const applied: string[] = attempted.filter((identity: string): boolean => !skipped.some((entry: { identity: string }): boolean => entry.identity === identity))
  let next: ThemeStateCurrent
  try {
    next = preserveThemeLocks(previous, candidate, preserveMetadata)
    const validation: ReturnType<typeof validateFoundationState> = validateFoundationState(next, registry)
    if (!validation.valid) return { state: null, result: { ok: false, applied: [], skipped: skipped.sort((a: { identity: string }, b: { identity: string }): number => a.identity.localeCompare(b.identity)), error: 'invalid-operation' } }
  } catch {
    return { state: null, result: { ok: false, applied: [], skipped: [...skipped, ...Array.from(locked.keys()).map((identity: string): { identity: string; reason: 'materialization-failed' } => ({ identity, reason: 'materialization-failed' as const }))].sort((a: { identity: string }, b: { identity: string }): number => a.identity.localeCompare(b.identity)), error: 'invalid-operation' } }
  }
  const fullySkipped: boolean = attempted.length > 0 && applied.length === 0
  return { state: next, result: { ok: !fullySkipped, applied: [...new Set(applied)].sort(), skipped: skipped.sort((a: { identity: string }, b: { identity: string }): number => a.identity.localeCompare(b.identity)) } }
}

export function foundationLockPath(path: string, mode: ThemeMode): string { return `${path}.${mode}` }

export function findFoundationLock(state: Pick<ThemeStateCurrent, 'locks'>, path: string, mode: ThemeMode): ThemeLockRecord | undefined {
  return state.locks.entries.find((entry: ThemeLockRecord): boolean => entry.identity === foundationLockIdentity(path, mode))
}

export async function createFoundationLock(state: ThemeStateCurrent, path: string, mode: ThemeMode, registry?: FilamentRegistry): Promise<ThemeLockRecord | null> {
  return createThemeLock(state, foundationLockIdentity(path, mode), registry)
}

export async function createThemeLock(state: ThemeStateCurrent, identity: string, registry?: FilamentRegistry): Promise<ThemeLockRecord | null> {
  await Promise.resolve()
  return createThemeLockSync(state, identity, registry)
}

export function createThemeLockSync(state: ThemeStateCurrent, identity: string, registry?: FilamentRegistry): ThemeLockRecord | null {
  if (registry && !identity.startsWith('theme.padding.') && !buildThemeLockInventory(state, registry).some(({ identity: candidate }: { identity: string }): boolean => candidate === identity)) return null
  const separator: number = identity.lastIndexOf(':')
  if (separator < 1) return null
  const namespacePath: string = identity.slice(0, separator)
  const mode: ThemeMode | 'shared' = identity.slice(separator + 1) as ThemeMode | 'shared'
  const snapshot: ReturnType<typeof resolveThemeLockSnapshot> = registry ? resolveThemeLockSnapshot(state, identity, registry) : null
  const value: ThemeLockValue | undefined = snapshot?.value === undefined ? undefined : JSON.parse(JSON.stringify(snapshot.value)) as ThemeLockValue
  if (value === undefined) return null
  const path: string = namespacePath.startsWith('foundation.') ? namespacePath.slice('foundation.'.length) : namespacePath.slice('theme.'.length)
  const sourcePath: string = mode === 'shared' ? path : `${path}.${mode}`
  const source: ThemeLockRecord['source'] = { kind: lockSourceKind(state, namespacePath, path, sourcePath, mode), path: sourcePath }
  const record: Omit<ThemeLockRecord, 'integrity'> = { identity, mode, value, valueType: value === null ? 'string' : typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : typeof value === 'string' && /^#[\da-f]{6,8}$/i.test(value) ? 'color' : typeof value === 'string' ? 'string' : 'composite', compatibility: 'filament-5.9', source }
  const digest: string = sha256Hex(canonicalJson(record))
  return { ...record, integrity: { algorithm: 'SHA-256', digest } }
}

function lockSourceKind(state: ThemeStateCurrent, namespacePath: string, path: string, sourcePath: string, mode: ThemeMode | 'shared'): ThemeLockRecord['source']['kind'] {
  if (namespacePath === 'theme.customCss') return 'runtime'
  if (!namespacePath.startsWith('foundation.')) return 'native'
  const paletteShade: RegExpMatchArray | null = /^palettes\.(primary|success|warning|danger|info|gray)\.shades\.(50|100|200|300|400|500|600|700|800|900|950)$/.exec(path)
  if (paletteShade && (mode === 'light' || mode === 'dark')) return isExplicitPath(state.foundations, `palettes.${paletteShade[1]}.${mode === 'dark' ? 'dark.' : ''}overrides.${paletteShade[2]}`) ? 'explicit' : 'generated'
  const raw: unknown = mode === 'light' || mode === 'dark' ? getPath(state.foundations, `${path}.${mode}`) : getPath(state.foundations, path)
  if (typeof raw === 'string' && (/^var\(--/.test(raw) || raw.startsWith('user.'))) return 'inherited'
  if (isExplicitPath(state.foundations, sourcePath)) return 'explicit'
  return 'native'
}

function resolveLockValue(state: ThemeStateCurrent, namespacePath: string, mode: ThemeMode | 'shared'): ThemeLockValue | undefined {
  const path: string = namespacePath.startsWith('foundation.') ? namespacePath.slice('foundation.'.length) : namespacePath.slice('theme.'.length)
  if (namespacePath === 'foundation.surfaces.page') return mode === 'light' || mode === 'dark' ? resolveFoundationValue(state.foundations, path, mode) : undefined
  if (namespacePath.startsWith('foundation.surfaces.') && (mode === 'light' || mode === 'dark')) return state.foundations.surfaces[path.split('.')[1] as keyof typeof state.foundations.surfaces][mode]
  const source: unknown = namespacePath.startsWith('foundation.') ? state.foundations : state
  const shadeMatch: RegExpMatchArray | null = /^palettes\.(primary|success|warning|danger|info|gray)\.(?:dark\.)?shades\.(50|100|200|300|400|500|600|700|800|900|950)$/.exec(path)
  if (shadeMatch && (mode === 'light' || mode === 'dark')) return resolvePaletteShade(state.foundations.palettes[shadeMatch[1] as keyof typeof state.foundations.palettes], Number(shadeMatch[2]) as keyof typeof state.foundations.palettes.primary.shades, mode)
  const value: unknown = getPath(source, path)
  if (mode === 'light' || mode === 'dark') {
    const modeValue: unknown = getPath(value, mode)
    return isThemeLockValue(modeValue) ? modeValue : undefined
  }
  return isThemeLockValue(value) ? value : undefined
}

export function preserveThemeLocks(previous: ThemeStateCurrent, candidate: ThemeStateCurrent, preserveMetadata: boolean = false): ThemeStateCurrent {
  const next: ThemeStateCurrent = structuredClone(candidate)
  next.locks = JSON.parse(JSON.stringify(preserveMetadata ? previous.locks : candidate.locks)) as ThemeStateCurrent['locks']
  for (const entry of next.locks.entries) {
    const separator: number = entry.identity.lastIndexOf(':')
    const identity: string = separator > 0 ? entry.identity.slice(0, separator) : entry.identity
    const mode: string = separator > 0 ? entry.identity.slice(separator + 1) : 'shared'
    const rootPath: string = identity.startsWith('foundation.') ? `foundations.${identity.slice('foundation.'.length)}` : identity.startsWith('theme.') ? identity.slice('theme.'.length) : ''
    if (!rootPath) continue
    const restored: boolean = materializeThemeLock(next, entry.identity, structuredClone(entry.value), previous)
    if (!restored) throw new Error(`Unable to materialize locked theme value: ${entry.identity}`)
  }
  return next
}

export function applyFoundationLocks(state: Pick<ThemeStateCurrent, 'locks'>, foundations: FoundationState, mode: ThemeMode): FoundationState {
  for (const entry of state.locks.entries) {
    if (!entry.identity.startsWith('foundation.')) continue
    const separator: number = entry.identity.lastIndexOf(':')
    const entryMode: string = entry.identity.slice(separator + 1)
    if (entryMode !== 'shared' && entryMode !== mode) continue
    const path: string = entry.identity.slice('foundation.'.length, separator)
    const targetPath: string = entryMode === 'shared' ? path : `${path}.${mode}`
    const paletteShade: RegExpMatchArray | null = /^palettes\.(primary|success|warning|danger|info|gray)\.shades\.(50|100|200|300|400|500|600|700|800|900|950)$/.exec(path)
    const paletteBase: RegExpMatchArray | null = /^palettes\.(primary|success|warning|danger|info|gray)\.base$/.exec(path)
    let applied: boolean = false
    if (paletteShade && (entryMode === 'light' || entryMode === 'dark') && typeof entry.value === 'string') {
      const palette: typeof foundations.palettes.primary = foundations.palettes[paletteShade[1] as keyof typeof foundations.palettes]
      const shade: keyof typeof palette.overrides = Number(paletteShade[2]) as keyof typeof palette.overrides
      if (entryMode === 'dark') palette.dark = { ...(palette.dark ?? {}), overrides: { ...(palette.dark?.overrides ?? {}), [shade]: entry.value } }
      else palette.overrides[shade] = entry.value
      rebuildPalette(palette, entryMode)
      applied = true
    } else if (paletteBase && (entryMode === 'light' || entryMode === 'dark') && typeof entry.value === 'string') {
      const palette: typeof foundations.palettes.primary = foundations.palettes[paletteBase[1] as keyof typeof foundations.palettes]
      if (entryMode === 'dark') palette.dark = { ...(palette.dark ?? {}), base: entry.value }
      else palette.base = entry.value
      rebuildPalette(palette, entryMode)
      applied = true
    } else applied = setPath(foundations as unknown as Record<string, unknown>, targetPath, structuredClone(entry.value))
    if (applied && !foundations.explicitPaths.includes(targetPath)) {
      foundations.explicitPaths = [...foundations.explicitPaths, targetPath]
    }
  }
  return foundations
}

function resolveFoundationValue(foundations: FoundationState, path: string, mode: ThemeMode): ThemeLockValue | undefined {
  if (path !== 'surfaces.page') return undefined
  const value: string = foundations.surfaces.page[mode]
  const match: RegExpMatchArray | null = /^var\(--gray-(50|100|200|300|400|500|600|700|800|900|950)\)$/.exec(value)
  if (!match && !/^#[\da-f]{6,8}$/i.test(value)) return undefined
  if (!match) return value
  return resolvePaletteShade(foundations.palettes.gray, Number(match[1]) as keyof typeof foundations.palettes.gray.shades, mode)
}

function getPath(value: unknown, path: string): unknown {
  return path.split('.').reduce((current: unknown, key: string): unknown => current !== null && typeof current === 'object' ? (current as Record<string, unknown>)[key] : undefined, value)
}

function isThemeLockValue(value: unknown): value is ThemeLockValue { return value === null || typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value)) || Array.isArray(value) || (typeof value === 'object' && value !== null) }
