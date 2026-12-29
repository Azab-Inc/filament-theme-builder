import type { CoverageFamily } from '@/models/coverage-family.model'
import type { CoverageManifest } from '@/models/coverage-manifest.model'
import type { CoverageManifestCounts } from '@/models/coverage-manifest-counts.model'
import type { CoverageManifestEntry } from '@/models/coverage-manifest-entry.model'
import type { CoverageManifestGate } from '@/models/coverage-manifest-gate.model'
import type { CoverageManifestParsedMetadata } from '@/models/coverage-manifest-parsed-metadata.model'
import type { CoverageManifestResult } from '@/models/coverage-manifest-result.model'
import type { CoverageReadiness } from '@/models/coverage-readiness.model'
import type { CoverageStatus } from '@/models/coverage-status.model'
import type { FilamentRegistry } from '@/models/theme-registry.model'
import { COVERAGE_FAMILIES, COVERAGE_INVENTORY_IDS, COVERAGE_STATUSES } from '@/registry/coverage-manifest-catalog'
import { COVERAGE_SHOWCASE_AREAS } from '@/registry/coverage-showcase-catalog'

const MANIFEST_SCHEMA: 'filament-visual-coverage' = 'filament-visual-coverage'
const NOT_APPLICABLE_EVIDENCE_PATTERN: RegExp = /^not applicable\s*[:—-]\s+\S/i
const VERIFIED_EVIDENCE_PATTERN: RegExp = /verified|passed|evidence/i
const INVALID_EVIDENCE_PATTERN: RegExp = /unverified|missing|selector-only/i
const VERSION_PATTERN: RegExp = /^\d+\.\d+\.\d+$/
const ID_PATTERN: RegExp = /^[a-z][a-z0-9-]*(?:\.[a-z0-9-]+)+$/
const REF_ID_PATTERN: RegExp = /^[a-z][a-z0-9-]*(?:\.[a-z0-9-]+)*$/
const REF_CELL_PATTERN: RegExp = /^`[^`]+`(?:\s*,\s*`[^`]+`)*$/

export function parseCoverageManifest(markdown: string): CoverageManifest {
  const lines: string[] = markdown.split(/\r?\n/)
  const metadata: CoverageManifestParsedMetadata = {}
  for (const line of lines) {
    const match: RegExpMatchArray | null = line.match(/^\s*-\s+(Manifest schema|Minimum supported Filament|Latest tested Filament):\s*(.*)$/)
    if (!match) continue
    const key: string = match[1] ?? ''
    const value: string = match[2] ?? ''
    if (key === 'Manifest schema') {
      if (metadata.schema !== undefined) throw new Error('Duplicate manifest schema metadata.')
      metadata.schema = parseBackticked(value, 'Invalid manifest schema metadata.')
    } else if (key === 'Minimum supported Filament') {
      if (metadata.minimumSupportedFilament !== undefined) throw new Error('Duplicate minimum supported Filament metadata.')
      metadata.minimumSupportedFilament = parseVersion(value, 'Invalid minimum supported Filament version.')
    } else {
      if (metadata.latestTestedFilament !== undefined) throw new Error('Duplicate latest tested Filament metadata.')
      metadata.latestTestedFilament = parseVersion(value, 'Invalid latest tested Filament version.')
    }
  }
  if (metadata.schema === undefined) throw new Error('Missing manifest schema metadata.')
  if (metadata.schema !== MANIFEST_SCHEMA) throw new Error('Unsupported manifest schema.')
  if (metadata.minimumSupportedFilament === undefined) throw new Error('Missing minimum supported Filament version.')
  if (metadata.latestTestedFilament === undefined) throw new Error('Missing latest tested Filament metadata.')

  const headerIndex: number = lines.findIndex((line: string): boolean => splitRow(line)?.join('|') === 'Coverage ID|Family|Status|Registry references|Showcase references|Evidence / gap')
  if (headerIndex < 0) throw new Error('Missing coverage manifest table header.')
  const separatorIndex: number = headerIndex + 1
  const separator: string[] | null = splitRow(lines[separatorIndex] ?? '')
  if (!separator || separator.length !== 6 || separator.some((cell: string): boolean => !/^:?-{3,}:?$/.test(cell))) throw new Error('Malformed coverage manifest table separator.')
  const entries: CoverageManifestEntry[] = []
  const seen: Set<string> = new Set<string>()
  for (let index: number = separatorIndex + 1; index < lines.length; index += 1) {
    const row: string[] | null = splitRow(lines[index] ?? '')
    if (!row) break
    if (row.length !== 6) throw new Error('Malformed coverage manifest table column count.')
    const entry: CoverageManifestEntry = parseRow(row)
    if (seen.has(entry.id)) throw new Error(`Duplicate coverage ID ${entry.id}.`)
    seen.add(entry.id)
    entries.push(entry)
  }
  if (entries.length === 0) throw new Error('Coverage manifest table contains no entries.')
  return { schema: metadata.schema, minimumSupportedFilament: metadata.minimumSupportedFilament, latestTestedFilament: metadata.latestTestedFilament, entries }
}

export function validateCoverageManifest(manifest: CoverageManifest, registry: FilamentRegistry): CoverageManifest {
  if (manifest.schema !== MANIFEST_SCHEMA) throw new Error('Unsupported manifest schema.')
  assertVersion(manifest.minimumSupportedFilament, 'minimum supported Filament')
  assertVersion(manifest.latestTestedFilament, 'latest tested Filament')
  const inventoryIds: Set<string> = new Set<string>(manifest.entries.map((entry: CoverageManifestEntry): string => entry.id))
  if (inventoryIds.size !== manifest.entries.length) throw new Error('Coverage inventory contains duplicate IDs.')
  if (manifest.entries.length !== COVERAGE_INVENTORY_IDS.length) throw new Error(`Coverage inventory must contain exactly ${COVERAGE_INVENTORY_IDS.length} entries.`)
  for (const requiredId of COVERAGE_INVENTORY_IDS) if (!inventoryIds.has(requiredId)) throw new Error(`Coverage inventory is missing ${requiredId}.`)
  const registryIds: Set<string> = new Set<string>(registry.entries.map((entry: { id: string }): string => entry.id))
  const seen: Set<string> = new Set<string>()
  for (const entry of manifest.entries) {
    if (seen.has(entry.id)) throw new Error(`Duplicate coverage ID ${entry.id}.`)
    seen.add(entry.id)
    if (!ID_PATTERN.test(entry.id)) throw new Error(`Invalid coverage ID ${entry.id}.`)
    if (!(COVERAGE_FAMILIES as readonly string[]).includes(entry.family)) throw new Error(`Invalid coverage family ${String(entry.family)} for ${entry.id}.`)
    if (!(COVERAGE_STATUSES as readonly string[]).includes(entry.status)) throw new Error(`Invalid coverage status ${String(entry.status)} for ${entry.id}.`)
    if (entry.evidence.trim().length === 0) throw new Error(`Coverage entry ${entry.id} requires evidence.`)
    if (entry.showcaseRefs.length === 0) throw new Error(`Coverage entry ${entry.id} requires a showcase reference.`)
    for (const showcaseRef of entry.showcaseRefs) {
      if (!Object.prototype.hasOwnProperty.call(COVERAGE_SHOWCASE_AREAS, showcaseRef)) throw new Error(`Unknown showcase reference ${showcaseRef} for ${entry.id}.`)
    }
    if (entry.status === 'missing' && entry.registryRefs.length > 0) throw new Error(`Missing coverage entry ${entry.id} must not have registry references.`)
    if ((entry.status === 'supported' || entry.status === 'partial') && entry.registryRefs.length === 0) throw new Error(`Coverage entry ${entry.id} requires at least one registry reference for status ${entry.status}.`)
    if (entry.status === 'supported' && (INVALID_EVIDENCE_PATTERN.test(entry.evidence) || !VERIFIED_EVIDENCE_PATTERN.test(entry.evidence))) throw new Error(`Coverage entry ${entry.id} requires verified evidence.`)
    if (entry.status === 'not-applicable' && !NOT_APPLICABLE_EVIDENCE_PATTERN.test(entry.evidence)) throw new Error(`Coverage entry ${entry.id} requires explicit non-applicable justification evidence.`)
    for (const registryRef of entry.registryRefs) {
      const isCanonicalCoverageReference: boolean = (COVERAGE_INVENTORY_IDS as readonly string[]).includes(registryRef) || registryRef === 'form.layout.repeater'
      if (!registryIds.has(registryRef) && !isCanonicalCoverageReference) throw new Error(`Unknown registry reference ${registryRef} for ${entry.id}.`)
    }
  }
  return manifest
}

export function evaluateCoverageReadiness(manifest: CoverageManifest): CoverageReadiness {
  const counts: CoverageManifestCounts = { total: manifest.entries.length, supported: 0, partial: 0, missing: 0, notApplicable: 0 }
  const blockingIds: string[] = []
  for (const entry of manifest.entries) {
    if (entry.status === 'supported') counts.supported += 1
    else if (entry.status === 'not-applicable') counts.notApplicable += 1
    else if (entry.status === 'partial') { counts.partial += 1; blockingIds.push(entry.id) }
    else { counts.missing += 1; blockingIds.push(entry.id) }
  }
  const versionsOrdered: boolean = isValidVersion(manifest.minimumSupportedFilament) && isValidVersion(manifest.latestTestedFilament) && compareVersions(manifest.minimumSupportedFilament, manifest.latestTestedFilament) <= 0
  const gate: CoverageManifestGate = {
    objectiveReady: counts.total > 0 && counts.supported + counts.notApplicable === counts.total && versionsOrdered,
    blockingCount: blockingIds.length,
    blockingIds,
  }
  return { counts, gate }
}

export function buildCoverageManifestResult(manifest: CoverageManifest, registry: FilamentRegistry): CoverageManifestResult {
  const validated: CoverageManifest = validateCoverageManifest(manifest, registry)
  const readiness: CoverageReadiness = evaluateCoverageReadiness(validated)
  return { manifest: validated, counts: readiness.counts, gate: readiness.gate }
}

function parseBackticked(value: string, message: string): string {
  const match: RegExpMatchArray | null = value.trim().match(/^`([^`]+)`$/)
  if (!match?.[1]) throw new Error(message)
  return match[1]
}

function parseVersion(value: string, message: string): string {
  const version: string = parseBackticked(value, message)
  if (!isValidVersion(version)) throw new Error(message)
  return version
}

function isValidVersion(version: string): boolean { return VERSION_PATTERN.test(version) }

function assertVersion(version: string, label: string): void {
  if (!isValidVersion(version)) throw new Error(`Invalid ${label} version ${version}.`)
}

function compareVersions(left: string, right: string): number {
  const leftParts: number[] = left.split('.').map((part: string): number => Number(part))
  const rightParts: number[] = right.split('.').map((part: string): number => Number(part))
  for (let index: number = 0; index < 3; index += 1) {
    const difference: number = (leftParts[index] ?? 0) - (rightParts[index] ?? 0)
    if (difference !== 0) return difference
  }
  return 0
}

function splitRow(line: string): string[] | null {
  const trimmed: string = line.trim()
  if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) return null
  const cells: string[] = []
  let current: string = ''
  for (let index: number = 1; index < trimmed.length - 1; index += 1) {
    const character: string = trimmed[index] ?? ''
    if (character === '|' && trimmed[index - 1] !== '\\') {
      cells.push(current.trim())
      current = ''
    } else {
      current += character
    }
  }
  cells.push(current.trim())
  return cells
}

function parseRow(cells: string[]): CoverageManifestEntry {
  const idCell: string = cells[0] ?? ''
  const id: string = parseBackticked(idCell, 'Invalid coverage ID.')
  if (!ID_PATTERN.test(id)) throw new Error(`Invalid coverage ID ${id}.`)
  const familyCell: string = cells[1] ?? ''
  if (!(COVERAGE_FAMILIES as readonly string[]).includes(familyCell)) throw new Error(`Invalid coverage family ${familyCell} for ${id}.`)
  const statusCell: string = cells[2] ?? ''
  if (!(COVERAGE_STATUSES as readonly string[]).includes(statusCell)) throw new Error(`Invalid coverage status ${statusCell} for ${id}.`)
  const registryRefs: string[] = parseRefs(cells[3] ?? '', 'registry reference', id)
  const showcaseRefs: string[] = parseRefs(cells[4] ?? '', 'showcase reference', id)
  const evidence: string = cells[5] ?? ''
  if (evidence.trim().length === 0) throw new Error(`Coverage entry ${id} requires evidence.`)
  if (statusCell === 'not-applicable' && !NOT_APPLICABLE_EVIDENCE_PATTERN.test(evidence)) throw new Error(`Coverage entry ${id} requires explicit non-applicable justification evidence.`)
  return {
    id,
    family: familyCell as CoverageFamily,
    status: statusCell as CoverageStatus,
    registryRefs,
    showcaseRefs,
    evidence,
  }
}

function parseRefs(cell: string, label: string, id: string): string[] {
  const value: string = cell.trim()
  if (value === 'none') return []
  if (!REF_CELL_PATTERN.test(value)) throw new Error(`Invalid ${label} list for ${id}.`)
  const refs: string[] = [...value.matchAll(/`([^`]+)`/g)].map((match: RegExpMatchArray): string => match[1] ?? '')
  if (refs.some((ref: string): boolean => !REF_ID_PATTERN.test(ref))) throw new Error(`Invalid ${label} for ${id}.`)
  return refs
}
