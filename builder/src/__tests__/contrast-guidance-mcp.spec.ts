import { describe, expect, it } from 'vitest'

import type { ContrastEvaluation } from '@/models/contrast-evaluation.model'
import type { ThemeRelayReadResult } from '@/models/theme-relay-read.model'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { buildThemeRelayDiscovery } from '@/utils/theme-relay-discovery'
import { parseThemeRelayIntent } from '@/utils/theme-relay-intent'
import { readThemeRelayTarget } from '@/utils/theme-relay-read'
import { createThemeRegistry } from '@/registry/theme-registry'

describe('contrast guidance MCP discovery and read boundary', (): void => {
  it('advertises the bounded foundations-only contrast catalog as read-only', (): void => {
    const discovery: Record<string, unknown> = buildThemeRelayDiscovery(createThemeRegistry())
    const contrast: Record<string, unknown> = discovery.contrast_guidance as Record<string, unknown>
    const pairs: Array<Record<string, unknown>> = contrast.pairs as Array<Record<string, unknown>>

    expect(discovery.target_kinds).toEqual(expect.arrayContaining(['contrast']))
    expect(contrast).toMatchObject({
      scope: 'foundations',
      target: { kind: 'contrast' },
      actions: ['read'],
      modes: ['light', 'dark'],
      requirement: { standard: 'wcag-aa-normal-text-guidance', minimumRatio: 4.5 },
      exclusions: ['semantic', 'raw', 'customCss', 'renderedStates'],
    })
    expect(pairs).toHaveLength(18)
    expect(pairs.filter((pair: Record<string, unknown>): boolean => pair.treatment === 'evaluated')).toHaveLength(12)
    expect(pairs.filter((pair: Record<string, unknown>): boolean => pair.treatment === 'exempt')).toHaveLength(6)
    expect(pairs.every((pair: Record<string, unknown>): boolean => typeof pair.id === 'string' && pair.id.startsWith('text.') && pair.id.includes('-on-surface.'))).toBe(true)
    expect(pairs.some((pair: Record<string, unknown>): boolean => pair.foreground === 'semantic' || pair.background === 'raw')).toBe(false)
    expect(String(contrast.notice)).toContain('does not certify the whole theme as accessible')
    expect(String(contrast.notice)).toContain('Disabled text rows are informational and exempt from normative AA failure guidance')
  })

  it('reads contrast guidance for the requested mode without mutating canonical state', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    const before: string = JSON.stringify(state)
    const lightIntent: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'read', target: { kind: 'contrast' }, mode: 'light' }), registry)!
    const darkIntent: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'read', target: { kind: 'contrast' }, mode: 'dark' }), registry)!

    expect(lightIntent).not.toBeNull()
    const light: ThemeRelayReadResult = readThemeRelayTarget(state, lightIntent, registry, 'theme-mcp', 1)
    const dark: ThemeRelayReadResult = readThemeRelayTarget(state, darkIntent, registry, 'theme-mcp', 1)

    expect(light).toMatchObject({ themeId: 'theme-mcp', revision: 1, mode: 'light', target: { kind: 'contrast' }, effective: null, provenance: 'derived' })
    expect(light.contrast).toMatchObject({ mode: 'light', requirement: { standard: 'wcag-aa-normal-text-guidance', minimumRatio: 4.5 } })
    expect(light.contrast?.pairs).toHaveLength(18)
    expect(dark.contrast?.pairs).toHaveLength(18)
    expect(dark.contrast?.pairs.filter((pair: ContrastEvaluation): boolean => pair.status === 'exempt')).toHaveLength(6)
    expect(JSON.stringify(state)).toBe(before)
  })

  it('denies contrast mutations and malformed or widened contrast targets', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const base: Record<string, unknown> = { schemaVersion: 1, kind: 'theme-intent', target: { kind: 'contrast' } }

    for (const action of ['set', 'reset', 'link', 'unlink', 'create-color', 'create-palette', 'update', 'remove', 'apply-values']) {
      expect(parseThemeRelayIntent(JSON.stringify({ ...base, action, value: '#123456' }), registry)).toBeNull()
    }
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, action: 'read', target: { kind: 'contrast', scope: 'semantic' } }), registry)).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, action: 'read', value: '#123456' }), registry)).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, action: 'read', mode: 'shared' }), registry)).toBeNull()
  })
})
