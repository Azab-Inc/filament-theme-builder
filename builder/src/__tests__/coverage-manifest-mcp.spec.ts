import { describe, expect, it } from 'vitest'

import type { CoverageManifestResult } from '@/models/coverage-manifest-result.model'
import type { ThemeRelayIntent } from '@/models/theme-relay-intent.model'
import type { ThemeRelayReadResult } from '@/models/theme-relay-read.model'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { applyThemeRelayIntent, parseThemeRelayIntent } from '@/utils/theme-relay-intent'
import { readThemeRelayTarget } from '@/utils/theme-relay-read'
import { buildThemeRelayDiscovery } from '@/utils/theme-relay-discovery'
import { createThemeRegistry } from '@/registry/theme-registry'
import { loadCoverageManifest } from '@/utils/coverage-manifest-source'

describe('coverage manifest MCP discovery and read boundary', (): void => {
  it('advertises coverage as a read-only shared target with bounded manifest metadata', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const expected: CoverageManifestResult = loadCoverageManifest()
    const discovery: Record<string, unknown> = buildThemeRelayDiscovery(registry)
    const coverage: Record<string, unknown> = discovery.coverage_manifest as Record<string, unknown>

    expect(discovery.target_kinds).toEqual(expect.arrayContaining(['coverage']))
    expect(coverage).toMatchObject({
      scope: 'builder',
      target: { kind: 'coverage' },
      modes: ['shared'],
      actions: ['read'],
      schema: 'filament-visual-coverage@1',
      minimumSupportedFilament: '5.9.0',
      latestTestedFilament: '5.9.0',
      entryCount: 134,
      counts: expected.counts,
      gate: expected.gate,
    })
    expect(JSON.stringify(discovery).length).toBeLessThan(1_048_576)
  })

  it('parses and reads the same derived manifest and readiness as the builder without mutating state', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const expected: CoverageManifestResult = loadCoverageManifest()
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    const before: string = JSON.stringify(state)
    const intent: ThemeRelayIntent | null = parseThemeRelayIntent(JSON.stringify({
      schemaVersion: 1, kind: 'theme-intent', action: 'read', target: { kind: 'coverage' },
    }), registry)

    expect(intent).not.toBeNull()
    const result: ThemeRelayReadResult = readThemeRelayTarget(state, intent!, registry, 'theme-coverage', 7)
    expect(result).toMatchObject({
      themeId: 'theme-coverage',
      revision: 7,
      mode: 'shared',
      target: { kind: 'coverage' },
      effective: null,
      provenance: 'derived',
    })
    expect(result.coverage).toEqual(expected)
    expect(JSON.stringify(result).length).toBeLessThan(1_048_576)
    expect(JSON.stringify(state)).toBe(before)
    expect(applyThemeRelayIntent(state, intent!, registry)).toEqual(state)
  })

  it('denies coverage mutations, values, modes, and widened target shapes', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const base: Record<string, unknown> = { schemaVersion: 1, kind: 'theme-intent', target: { kind: 'coverage' } }

    for (const action of ['set', 'reset', 'link', 'unlink', 'create-color', 'create-palette', 'update', 'remove', 'lock', 'unlock', 'apply-values']) {
      expect(parseThemeRelayIntent(JSON.stringify({ ...base, action, value: '#123456' }), registry)).toBeNull()
      expect(parseThemeRelayIntent(JSON.stringify({ ...base, action }))).toBeNull()
    }
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, action: 'read', value: '#123456' }), registry)).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, action: 'read', mode: 'light' }), registry)).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, action: 'read', mode: 'dark' }), registry)).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, action: 'read', target: { kind: 'coverage', scope: 'all' } }), registry)).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, action: 'read', target: { kind: 'coverage', id: 'page.nested-resource' } }), registry)).toBeNull()
  })
})
