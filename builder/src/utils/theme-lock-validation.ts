import type { ThemeLockMetadata } from '@/models/theme-lock-metadata.model'
import type { ThemeLockRecord } from '@/models/theme-lock-record.model'
import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeLockValue } from '@/models/theme-lock-value.model'
import { buildThemeLockInventory } from '@/utils/theme-lock-inventory'
import { sha256Hex } from '@/utils/sha256'
import { canonicalJson } from '@/utils/canonical-json'

const MAX_LOCK_ENTRIES: number = 4096

export function validateThemeLocks(value: unknown, state?: ThemeStateCurrent, registry?: FilamentRegistry): string | null {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.entries) || value.entries.length > MAX_LOCK_ENTRIES || !exactKeys(value, ['version', 'entries'])) return 'Lock metadata must contain version 1 and a bounded entries array'
  if (value.entries.length === 0) return null
  const identities: Set<string> = new Set<string>()
  const descriptors: ReturnType<typeof buildThemeLockInventory> = state && registry ? buildThemeLockInventory(state, registry) : []
  const knownIdentities: Set<string> | null = state && registry ? new Set(descriptors.map(({ identity }: { identity: string }): string => identity)) : null
  for (const entry of value.entries as unknown[]) {
    if (!isRecord(entry) || !exactKeys(entry, ['identity', 'mode', 'value', 'valueType', 'compatibility', 'source', 'integrity']) || typeof entry.identity !== 'string' || !isKnownIdentity(entry.identity)) return 'Lock identity is invalid'
    if (identities.has(entry.identity)) return 'Lock identity is duplicated'
    identities.add(entry.identity)
    if (knownIdentities && !knownIdentities.has(entry.identity)) return 'Lock identity is not an editable inventory target'
    const descriptor: ReturnType<typeof buildThemeLockInventory>[number] | undefined = descriptors.find(({ identity }: { identity: string }): boolean => identity === entry.identity)
    const sourcePath: unknown = isRecord(entry.source) ? entry.source.path : undefined
    if (descriptor) {
      const descriptorValue: ThemeLockValue | undefined = descriptor.value
      if (descriptorValue === undefined || descriptor.valueType === undefined || entry.valueType !== descriptor.valueType || (sourcePath !== descriptor.path && sourcePath !== `${descriptor.path}.${entry.mode}`) || !compatibleValue(entry.value, descriptor.valueType) || canonicalJson(entry.value) !== canonicalJson(descriptorValue)) return 'Lock value does not match the current editable descriptor'
    }
    const identityMode: string | undefined = entry.identity.split(':')[1]
    if (!['light', 'dark', 'shared'].includes(String(entry.mode)) || identityMode !== entry.mode) return 'Lock mode is invalid'
    if (!['color', 'string', 'number', 'boolean', 'composite'].includes(String(entry.valueType))) return 'Lock value type is invalid'
    if (entry.compatibility !== 'filament-5.9') return 'Lock compatibility is invalid'
    if (!isRecord(entry.source) || !exactKeys(entry.source, ['kind', 'path']) || !['explicit', 'inherited', 'generated', 'native', 'runtime'].includes(String(entry.source.kind)) || typeof entry.source.path !== 'string' || !/^[a-zA-Z0-9_.%:~\-]{1,200}$/.test(entry.source.path)) return 'Lock provenance is invalid'
    if (!isRecord(entry.integrity) || !exactKeys(entry.integrity, ['algorithm', 'digest']) || entry.integrity.algorithm !== 'SHA-256' || typeof entry.integrity.digest !== 'string' || !/^[a-f0-9]{64}$/.test(entry.integrity.digest)) return 'Lock integrity is invalid'
    if (!compatibleValue(entry.value, String(entry.valueType))) return 'Lock value is incompatible with its declared type'
    const payload: Record<string, unknown> = Object.fromEntries(Object.entries(entry).filter(([key]: [string, unknown]): boolean => key !== 'integrity'))
    if (sha256Hex(canonicalJson(payload)) !== entry.integrity.digest) return 'Lock integrity digest does not match metadata'
  }
  return null
}

export function cloneThemeLocks(value: ThemeLockMetadata): ThemeLockMetadata { return structuredClone(value) }
export type { ThemeLockRecord }
function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value) }
function exactKeys(value: Record<string, unknown>, keys: string[]): boolean { return Object.keys(value).sort().join('|') === [...keys].sort().join('|') }
function compatibleValue(value: unknown, valueType: string): boolean {
  if (valueType === 'color') return typeof value === 'string' && /^#[\da-f]{6,8}$/i.test(value)
  if (valueType === 'string') return value === null || typeof value === 'string'
  if (valueType === 'number') return typeof value === 'number' && Number.isFinite(value)
  if (valueType === 'boolean') return typeof value === 'boolean'
  return isJsonValue(value)
}

function isJsonValue(value: unknown, depth: number = 0): boolean {
  if (depth > 8) return false
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true
  if (typeof value === 'number') return Number.isFinite(value)
  if (Array.isArray(value)) return value.length <= 256 && value.every((entry: unknown): boolean => isJsonValue(entry, depth + 1))
  return isRecord(value) && Object.keys(value).length <= 256 && Object.values(value).every((entry: unknown): boolean => isJsonValue(entry, depth + 1))
}

function isKnownIdentity(identity: string): boolean {
  const match: RegExpMatchArray | null = /^(foundation|theme)\.([a-zA-Z0-9_.%:~\-]{1,200}):(light|dark|shared)$/.exec(identity)
  if (!match) return false
  const path: string = match[2]!
  if (path.includes('..') || path.startsWith('.') || path.endsWith('.') || path.includes('explicitPaths') || path.includes('provenanceVersion') || path === 'locks' || path === 'schemaVersion') return false
  if (match[1] === 'foundation') return /^(surfaces\.(page|sidebar|topbar|card|elevated|input)|borders\.(default|strong)|text\.(primary|muted|disabled)|typography(\.(body|heading|mono))?|spacing\.[a-zA-Z0-9_.-]+|density|radius|borderWidth|shadow|palettes\.(primary|success|warning|danger|info|gray)\.(base|shades\.(50|100|200|300|400|500|600|700|800|900|950)|dark\.(base|shades\.(50|100|200|300|400|500|600|700|800|900|950)))|userTokens\.(colors|palettes)\.[a-zA-Z0-9_-]{1,64}.*)$/.test(path)
  return /^(semantic\.[a-zA-Z0-9_.%~-]+|raw\.[a-f\d]{32}\.[a-z-]+|padding\.[a-zA-Z0-9_.%~-]+|border\.[a-zA-Z0-9_.%~-]+|overrides|rawOverrides|uniqueElementIds|padding|borderEdges|icons|branding|customCss)(\.[a-zA-Z0-9_.%~-]+)*$/.test(path)
}
