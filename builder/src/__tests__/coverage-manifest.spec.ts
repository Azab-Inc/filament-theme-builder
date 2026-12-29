import { readFileSync } from 'node:fs'
import checkpoint from '@/registry/coverage-checkpoint.json'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { CoverageManifest } from '@/models/coverage-manifest.model'
import type { CoverageManifestEntry } from '@/models/coverage-manifest-entry.model'
import type { CoverageManifestResult } from '@/models/coverage-manifest-result.model'
import { COVERAGE_FAMILIES, COVERAGE_STATUSES } from '@/registry/coverage-manifest-catalog'
import { createThemeRegistry } from '@/registry/theme-registry'
import { COVERAGE_SHOWCASE_AREAS } from '@/registry/coverage-showcase-catalog'
import { buildCoverageManifestResult, evaluateCoverageReadiness, parseCoverageManifest, validateCoverageManifest } from '@/utils/coverage-manifest'
import { loadCoverageManifest } from '@/utils/coverage-manifest-source'

const workspaceRoot: string = resolve(process.cwd(), '..')
const rootCoveragePath: string = resolve(workspaceRoot, 'COVERAGE.md')
const generatedCoveragePath: string = resolve(process.cwd(), 'src/registry/coverage-manifest.md')
const specPath: string = resolve(workspaceRoot, 'docs/superpowers/specs/2026-11-18-filament-component-variant-coverage-design.md')
const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()

function specInventoryIds(): string[] {
  const spec: string = readFileSync(specPath, 'utf8')
  const inventory: string = spec.split('## Inventory')[1]?.split('## Variant model')[0] ?? ''
  return [...inventory.matchAll(/^\| `([^`]+)` \|/gm)].map((match: RegExpMatchArray): string => match[1] ?? '')
}

function historicalShowcaseIds(): string[] {
  const coverage: string = readFileSync(rootCoveragePath, 'utf8')
  const section: string = coverage.split('## Phase 1 and demo-showcase coverage contract')[1]?.split('### Named showcase fixtures')[0] ?? ''
  return [...section.matchAll(/^\| `([^`]+)` \|/gm)].map((match: RegExpMatchArray): string => match[1] ?? '')
}

function canonicalManifest(): CoverageManifest {
  return parseCoverageManifest(readFileSync(rootCoveragePath, 'utf8'))
}

function copyManifest(transform: (manifest: CoverageManifest) => CoverageManifest): CoverageManifest {
  return transform(canonicalManifest())
}

function replaceEntry(manifest: CoverageManifest, id: string, change: Partial<CoverageManifestEntry>): CoverageManifest {
  return {
    ...manifest,
    entries: manifest.entries.map((entry: CoverageManifestEntry): CoverageManifestEntry => entry.id === id ? { ...entry, ...change } : entry),
  }
}

function minimalManifest(entry: Partial<CoverageManifestEntry> = {}): CoverageManifest {
  return {
    schema: 'filament-visual-coverage',
    minimumSupportedFilament: '5.9.0',
    latestTestedFilament: '5.9.0',
    entries: [{
      id: 'test.supported', family: 'actions', status: 'supported', registryRefs: ['action.button'], showcaseRefs: ['showcase.actions'], evidence: 'Synthetic verified evidence.', ...entry,
    }],
  }
}

function serializeManifest(manifest: CoverageManifest): string {
  const refs: (refs: readonly string[]) => string = (values: readonly string[]): string => values.length ? values.map((value: string): string => `\`${value}\``).join(', ') : 'none'
  return [
    '- Manifest schema: `' + manifest.schema + '`',
    '- Minimum supported Filament: `' + manifest.minimumSupportedFilament + '`',
    '- Latest tested Filament: `' + manifest.latestTestedFilament + '`',
    '',
    '| Coverage ID | Family | Status | Registry references | Showcase references | Evidence / gap |',
    '| --- | --- | --- | --- | --- | --- |',
    ...manifest.entries.map((entry: CoverageManifestEntry): string => `| \`${entry.id}\` | ${entry.family} | ${entry.status} | ${refs(entry.registryRefs)} | ${refs(entry.showcaseRefs)} | ${entry.evidence} |`),
  ].join('\n')
}

describe('canonical Filament visual coverage manifest', (): void => {
  it('keeps the committed builder source byte-identical to canonical COVERAGE.md', (): void => {
    expect(readFileSync(generatedCoveragePath, 'utf8')).toBe(readFileSync(rootCoveragePath, 'utf8'))
  })

  it('labels the historical demo-panel record separately from the canonical coverage gate', (): void => {
    const coverage: string = readFileSync(rootCoveragePath, 'utf8')
    const parts: string[] = coverage.split('## Historical demo-panel coverage record')

    expect(coverage.startsWith('# Filament theme coverage\n')).toBe(true)
    expect(parts).toHaveLength(2)
    const canonicalSection: string = (parts[0] ?? '').replace(/\s+/g, ' ')
    const historicalSection: string = (parts[1] ?? '').replace(/\s+/g, ' ')
    expect(canonicalSection).toContain('## Filament visual coverage manifest')
    expect(canonicalSection).not.toContain('not the complete')
    expect(canonicalSection).toContain('The historical demo-panel record follows separately below')
    expect(historicalSection).toContain('## Domain and resource coverage')
    expect(historicalSection).toContain('not the complete first-party Filament visual coverage gate described by FTB-032/039')
  })

  it('covers the fixed 132-ID spec inventory plus the two required panel capabilities', (): void => {
    const manifest: CoverageManifest = canonicalManifest()
    const expectedIds: string[] = [...specInventoryIds(), 'navigation.profile', 'page.nested-resource']
    const actualIds: string[] = manifest.entries.map((entry: CoverageManifestEntry): string => entry.id)

    expect(specInventoryIds()).toHaveLength(132)
    expect(actualIds).toHaveLength(134)
    expect(new Set(actualIds).size).toBe(134)
    expect([...actualIds].sort()).toEqual([...expectedIds].sort())

    const familyCounts: Record<string, number> = {}
    for (const entry of manifest.entries) familyCounts[entry.family] = (familyCounts[entry.family] ?? 0) + 1
    expect(familyCounts).toEqual({
      widgets: 12,
      layouts: 15,
      forms: 22,
      infolists: 8,
      tables: 27,
      actions: 9,
      notifications: 4,
      support: 21,
      panel: 16,
    })
  })

  it('declares schema and version metadata aligned with the installed Filament 5.9.0 demo', (): void => {
    const manifest: CoverageManifest = canonicalManifest()
    const lock: { packages: Array<{ name: string; version: string }> } = JSON.parse(readFileSync(resolve(workspaceRoot, 'demo/composer.lock'), 'utf8')) as { packages: Array<{ name: string; version: string }> }
    const filament: { name: string; version: string } | undefined = lock.packages.find((pkg: { name: string; version: string }): boolean => pkg.name === 'filament/filament')

    expect(manifest.schema).toBe('filament-visual-coverage')
    expect(manifest.minimumSupportedFilament).toBe('5.9.0')
    expect(manifest.latestTestedFilament).toBe('5.9.0')
    expect(manifest.latestTestedFilament).toBe(filament?.version.replace(/^v/, ''))
  })

  it('uses the honest status vocabulary and records verified batch-A/B promotions plus approved not-applicable alias dispositions', (): void => {
    const manifest: CoverageManifest = canonicalManifest()
    expect(COVERAGE_STATUSES).toEqual(['supported', 'partial', 'not-applicable', 'missing'])
    expect(COVERAGE_FAMILIES).toEqual(['widgets', 'layouts', 'forms', 'infolists', 'tables', 'actions', 'notifications', 'support', 'panel'])
    expect(manifest.entries.every((entry: CoverageManifestEntry): boolean => (COVERAGE_STATUSES as readonly string[]).includes(entry.status))).toBe(true)
    expect(evaluateCoverageReadiness(manifest).counts).toEqual(checkpoint.counts)
    for (const [id, [owner, selector]] of Object.entries(checkpoint.candidates)) {
      const entry: CoverageManifestEntry | undefined = manifest.entries.find((candidate: CoverageManifestEntry): boolean => candidate.id === id)
      expect(entry?.status, id).toBe(Object.prototype.hasOwnProperty.call(checkpoint.aliases,id) ? 'not-applicable' : 'partial')
      expect(entry?.registryRefs, id).toEqual([owner])
      const owners: string[] = registry.entries.filter((item: typeof registry.entries[number]): boolean => item.selectors.includes(selector!) && !item.selectorAliases?.[selector!]).map((item: typeof registry.entries[number]): string => item.id)
      expect(owners,id).toEqual([owner])
      if (entry?.status === 'not-applicable') {
        expect(owners,id).toEqual([owner])
        expect(entry?.registryRefs, id).toEqual([owner])
        expect(registry.entries.some((item: typeof registry.entries[number]): boolean => item.id === owner), id).toBe(true)
        expect(owners.filter((candidate: string): boolean => candidate !== owner), id).toEqual([])
      }
      else expect(owners.filter((candidate: string): boolean => candidate !== owner),id).toEqual([])
    }
  })

  it('resolves every registry and showcase reference against canonical catalogs', (): void => {
    const manifest: CoverageManifest = canonicalManifest()
    const registryIds: Set<string> = new Set(registry.entries.map((entry: { id: string }): string => entry.id))
    expect(validateCoverageManifest(manifest, registry)).toEqual(manifest)
    expect(Object.keys(COVERAGE_SHOWCASE_AREAS).sort()).toEqual(historicalShowcaseIds().sort())
    for (const entry of manifest.entries) {
      expect(entry.showcaseRefs.length, entry.id).toBeGreaterThan(0)
      expect(entry.showcaseRefs.every((id: string): boolean => Object.prototype.hasOwnProperty.call(COVERAGE_SHOWCASE_AREAS, id)), entry.id).toBe(true)
      expect(entry.registryRefs.every((id: string): boolean => registryIds.has(id)), entry.id).toBe(true)
      if (entry.status === 'missing') expect(entry.registryRefs, entry.id).toEqual([])
      else if (entry.status !== 'not-applicable') expect(entry.registryRefs.length, entry.id).toBeGreaterThan(0)
      expect(entry.evidence.trim().length, entry.id).toBeGreaterThan(0)
    }
  })

  it('keeps Relation Managers and Nested Resources separate and honest', (): void => {
    const manifest: CoverageManifest = canonicalManifest()
    const relationManager: CoverageManifestEntry | undefined = manifest.entries.find((entry: CoverageManifestEntry): boolean => entry.id === 'page.relation-manager')
    const nestedResource: CoverageManifestEntry | undefined = manifest.entries.find((entry: CoverageManifestEntry): boolean => entry.id === 'page.nested-resource')

    expect(relationManager).toBeDefined()
    expect(nestedResource).toBeDefined()
    expect(relationManager?.id).not.toBe(nestedResource?.id)
    expect(relationManager).toMatchObject({ family: 'panel', status: 'missing', registryRefs: [], showcaseRefs: ['relation-manager'] })
    expect(nestedResource).toMatchObject({ family: 'panel', status: 'missing', registryRefs: [], showcaseRefs: ['nested-resource'] })
    expect(relationManager?.evidence).toContain('Relation Manager')
    expect(nestedResource?.evidence).toContain('Nested Resource')
    expect(relationManager?.evidence).not.toBe(nestedResource?.evidence)
  })

  it('includes explicit authentication, profile, and tenant coverage', (): void => {
    const manifest: CoverageManifest = canonicalManifest()
    const entries: Map<string, CoverageManifestEntry> = new Map(manifest.entries.map((entry: CoverageManifestEntry): [string, CoverageManifestEntry] => [entry.id, entry]))
    for (const id of ['navigation.login', 'navigation.auth.simple', 'navigation.profile', 'navigation.user-menu', 'navigation.tenant-menu']) {
      const entry: CoverageManifestEntry | undefined = entries.get(id)
      expect(entry, id).toBeDefined()
      expect(entry?.showcaseRefs, id).toContain('showcase.navigation')
      expect(entry?.status, id).toBe('partial')
    }
    expect(entries.get('navigation.profile')?.registryRefs).toContain('navigation.profile-menu')
    expect(entries.get('navigation.user-menu')?.registryRefs).toContain('navigation.profile-menu')
    expect(entries.get('navigation.tenant-menu')?.registryRefs).toContain('navigation.tenant-switcher')
  })

  it('derives a conservative blocked readiness gate from the same parsed manifest', (): void => {
    const manifest: CoverageManifest = canonicalManifest()
    const result: CoverageManifestResult = buildCoverageManifestResult(manifest, registry)
    expect(result.manifest).toEqual(manifest)
    expect(result.counts.total).toBe(134)
    expect(result.counts).toEqual(checkpoint.counts)
    expect(result.gate.objectiveReady).toBe(false)
    expect(result.gate.blockingCount).toBe(checkpoint.blocking)
    expect(result.gate.blockingIds).toHaveLength(checkpoint.blocking)
    expect(result.gate.blockingIds).toContain('page.relation-manager')
    expect(result.gate.blockingIds).toContain('page.nested-resource')
    expect(loadCoverageManifest()).toEqual(result)
  })

  it('turns the objective gate ready only when every entry is supported and version bounds agree', (): void => {
    const ready: CoverageManifest = minimalManifest()
    expect(evaluateCoverageReadiness(ready)).toEqual({
      counts: { total: 1, supported: 1, partial: 0, missing: 0, notApplicable: 0 },
      gate: { objectiveReady: true, blockingCount: 0, blockingIds: [] },
    })
    expect(evaluateCoverageReadiness(minimalManifest({ status: 'partial' }))).toEqual({
      counts: { total: 1, supported: 0, partial: 1, missing: 0, notApplicable: 0 },
      gate: { objectiveReady: false, blockingCount: 1, blockingIds: ['test.supported'] },
    })
    expect(evaluateCoverageReadiness(minimalManifest({ status: 'missing' }))).toEqual({
      counts: { total: 1, supported: 0, partial: 0, missing: 1, notApplicable: 0 },
      gate: { objectiveReady: false, blockingCount: 1, blockingIds: ['test.supported'] },
    })
    expect(evaluateCoverageReadiness({ ...ready, minimumSupportedFilament: '5.10.0', latestTestedFilament: '5.9.0' }).gate.objectiveReady).toBe(false)
    expect(evaluateCoverageReadiness({ ...ready, entries: [] })).toEqual({
      counts: { total: 0, supported: 0, partial: 0, missing: 0, notApplicable: 0 },
      gate: { objectiveReady: false, blockingCount: 0, blockingIds: [] },
    })
  })

  it('rejects truncated or substituted runtime inventories before readiness evaluation', (): void => {
    const manifest: CoverageManifest = canonicalManifest()
    expect((): CoverageManifest => validateCoverageManifest({ ...manifest, entries: manifest.entries.slice(0, -1) }, registry)).toThrow(/exactly 134/i)
    const substituted: CoverageManifest = { ...manifest, entries: manifest.entries.map((entry: CoverageManifestEntry, index: number): CoverageManifestEntry => index === 0 ? { ...entry, id: 'substituted.entry' } : entry) }
    expect((): CoverageManifest => validateCoverageManifest(substituted, registry)).toThrow(/missing widget\.custom/i)
  })

  it('accepts an approved non-applicable disposition with justification and excludes it from blocking', (): void => {
    const manifest: CoverageManifest = replaceEntry(canonicalManifest(), 'navigation.tenant-menu', {
      status: 'not-applicable', registryRefs: [], evidence: 'Not applicable: the demo has no configured tenancy or switchable tenant URLs.',
    })
    expect(validateCoverageManifest(manifest, registry)).toEqual(manifest)
    expect(evaluateCoverageReadiness(manifest)).toMatchObject({
      counts: { ...checkpoint.counts, partial: checkpoint.counts.partial-1, notApplicable: checkpoint.counts.notApplicable+1 },
      gate: { objectiveReady: false, blockingCount: checkpoint.blocking-1 },
    })
    const entry: CoverageManifestEntry | undefined = manifest.entries.find((candidate: CoverageManifestEntry): boolean => candidate.id === 'navigation.tenant-menu')
    expect(entry?.status).toBe('not-applicable')
    expect(entry?.registryRefs).toEqual([])

    const ready: CoverageManifest = minimalManifest({
      status: 'not-applicable', registryRefs: [], evidence: 'Not applicable: component is visually identical to action.button.',
    })
    expect(evaluateCoverageReadiness(ready)).toEqual({
      counts: { total: 1, supported: 0, partial: 0, missing: 0, notApplicable: 1 },
      gate: { objectiveReady: true, blockingCount: 0, blockingIds: [] },
    })
  })

  it('requires explicit justification evidence for non-applicable entries', (): void => {
    const withoutReason: CoverageManifest = minimalManifest({ status: 'not-applicable', registryRefs: [], evidence: 'Not applicable.' })
    expect((): CoverageManifest => parseCoverageManifest(serializeManifest(withoutReason))).toThrow(/justification/i)
    expect((): CoverageManifest => validateCoverageManifest(replaceEntry(canonicalManifest(), 'navigation.tenant-menu', {
      status: 'not-applicable', registryRefs: [], evidence: 'Not applicable.',
    }), registry)).toThrow(/justification/i)
  })
})

describe('coverage manifest parser and validator', (): void => {
  it('rejects version-suffixed schemas in memory without a compatibility fallback', (): void => {
    for (const schema of ['filament-visual-coverage@1', 'filament-visual-coverage@2']) {
      expect((): CoverageManifest => validateCoverageManifest({ ...minimalManifest(), schema: schema as CoverageManifest['schema'] }, registry)).toThrow(/schema/i)
    }
  })

  it('round-trips refs, escaped evidence pipes, and empty ref lists through Markdown', (): void => {
    const manifest: CoverageManifest = minimalManifest({ evidence: 'Evidence with an escaped \\| pipe.', registryRefs: [], showcaseRefs: ['showcase.actions'] })
    const serialized: string = serializeManifest(manifest)
    const parsed: CoverageManifest = parseCoverageManifest(serialized.replace('Synthetic verified evidence.', 'Evidence with an escaped \\| pipe.'))
    expect(parsed).toEqual(manifest)
    expect(parseCoverageManifest(serializeManifest(canonicalManifest()))).toEqual(canonicalManifest())
  })

  it('rejects malformed metadata, schema, versions, and missing tables', (): void => {
    const source: string = readFileSync(rootCoveragePath, 'utf8')
    expect((): CoverageManifest => parseCoverageManifest(source.replace('- Manifest schema: `filament-visual-coverage`', ''))).toThrow(/manifest schema/i)
    expect((): CoverageManifest => parseCoverageManifest(source.replace('filament-visual-coverage', 'filament-visual-coverage@1'))).toThrow(/schema/i)
    expect((): CoverageManifest => parseCoverageManifest(source.replace('filament-visual-coverage', 'filament-visual-coverage@2'))).toThrow(/schema/i)
    expect((): CoverageManifest => parseCoverageManifest(source.replace('filament-visual-coverage', 'filament-visual-coverage@3'))).toThrow(/schema/i)
    expect((): CoverageManifest => parseCoverageManifest(source.replace('Minimum supported Filament: `5.9.0`', 'Minimum supported Filament: `5.9`'))).toThrow(/version/i)
    expect((): CoverageManifest => parseCoverageManifest(source.replace('Latest tested Filament: `5.9.0`', ''))).toThrow(/latest tested/i)
    expect((): CoverageManifest => parseCoverageManifest(source.replace('| Coverage ID | Family | Status | Registry references | Showcase references | Evidence / gap |', ''))).toThrow(/table/i)
    expect((): CoverageManifest => parseCoverageManifest(`${source}\n- Manifest schema: \`filament-visual-coverage\``)).toThrow(/duplicate/i)
  })

  it('rejects duplicate IDs, bad statuses, families, IDs, columns, and empty evidence', (): void => {
    const source: string = readFileSync(rootCoveragePath, 'utf8')
    const rowPattern: RegExp = /^\| `page\.nested-resource` \|.*$/m
    const row: string | undefined = source.match(rowPattern)?.[0]
    expect(row).toBeDefined()
    expect((): CoverageManifest => parseCoverageManifest(source.replace(row!, `${row!}\n${row!}`))).toThrow(/duplicate/i)
    expect((): CoverageManifest => parseCoverageManifest(source.replace(row!, row!.replace('| missing |', '| ready |')))).toThrow(/status/i)
    expect((): CoverageManifest => parseCoverageManifest(source.replace(row!, row!.replace('| panel |', '| misc |')))).toThrow(/family/i)
    expect((): CoverageManifest => parseCoverageManifest(source.replace(row!, row!.replace('`page.nested-resource`', '`Page_Nested`')))).toThrow(/coverage id/i)
    expect((): CoverageManifest => parseCoverageManifest(source.replace(row!, `${row!} extra |`))).toThrow(/column/i)
    expect((): CoverageManifest => parseCoverageManifest(source.replace(row!, row!.replace(/\| [^|]+ \|$/m, '|  |')))).toThrow(/evidence/i)
  })

  it('rejects unresolved registry and showcase references and status/ref contradictions', (): void => {
    const base: CoverageManifest = canonicalManifest()
    expect((): CoverageManifest => validateCoverageManifest(replaceEntry(base, 'action.button', { registryRefs: ['not.a.registry.entry'] }), registry)).toThrow(/registry reference/i)
    expect((): CoverageManifest => validateCoverageManifest(replaceEntry(base, 'action.button', { showcaseRefs: ['showcase.unknown'] }), registry)).toThrow(/showcase reference/i)
    expect((): CoverageManifest => validateCoverageManifest(replaceEntry(base, 'action.button', { registryRefs: [] }), registry)).toThrow(/registry reference/i)
    expect((): CoverageManifest => validateCoverageManifest(replaceEntry(base, 'page.relation-manager', { registryRefs: ['action.button'] }), registry)).toThrow(/missing.*registry/i)
    expect((): CoverageManifest => validateCoverageManifest(replaceEntry(base, 'action.button', { showcaseRefs: [] }), registry)).toThrow(/showcase reference/i)
    expect((): CoverageManifest => validateCoverageManifest(replaceEntry(base, 'action.button', { evidence: '   ' }), registry)).toThrow(/evidence/i)
    expect((): CoverageManifest => validateCoverageManifest(copyManifest((manifest: CoverageManifest): CoverageManifest => ({ ...manifest, entries: [...manifest.entries, manifest.entries[0]!] })), registry)).toThrow(/duplicate/i)
  })
})
