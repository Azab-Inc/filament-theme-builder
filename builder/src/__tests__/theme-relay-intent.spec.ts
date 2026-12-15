import { describe, expect, it } from 'vitest'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { applyThemeRelayIntent, parseThemeRelayIntent } from '@/utils/theme-relay-intent'
import { createThemeRegistry } from '@/registry/theme-registry'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'
import { readThemeRelayTarget } from '@/utils/theme-relay-read'
import { projectFoundations } from '@/utils/foundation-projection'
import { buildThemeRelayDiscovery } from '@/utils/theme-relay-discovery'
import { buildThemeLockInventory } from '@/utils/theme-lock-inventory'
import { modeTargetLockIdentity } from '@/utils/mode-target-lock-identity'
import type { ModeLinkTarget } from '@/models/mode-link-target.model'

describe('canonical relay token intents', () => {
  it('discovers every registry semantic scope with exact target metadata', (): void => {
    const discovery: Record<string, unknown> = buildThemeRelayDiscovery(createThemeRegistry())
    const targets: Array<Record<string, unknown>> = discovery.semantic_targets as Array<Record<string, unknown>>
    expect(targets.length).toBeGreaterThan(0)
    expect(new Set(targets.map((entry: Record<string, unknown>): string => String((entry.target as Record<string, unknown>).scope)))).toEqual(new Set(['global', 'component', 'variant', 'state']))
    for (const entry of targets) expect(entry).toMatchObject({ type: expect.any(String), modes: ['light', 'dark'], actions: ['read', 'preview', 'set', 'reset'] })
  })
  it.each([
    ['modal.content', '.fi-modal-content'],
    ['modal.heading', '.fi-modal-heading'],
    ['notification.item', '.fi-no-notification .fi-no-notification-text'],
    ['notification.success.item', '.fi-no-notification.fi-status-success .fi-no-notification-text'],
    ['dashboard.stats', '.fi-wi-stats-overview-stat-value'],
    ['dashboard.chart', '.fi-wi-chart-text-color'],
    ['infolist.entry.text', '.fi-in-text'],
    ['form.product-reference', '.fi-ftb-product-reference'],
    ['form.contact-phone-placeholder', '.fi-ftb-contact-phone::placeholder'],
    ['form.control.date', '.fi-ftb-product-launch-date'],
    ['form.control.file-upload', '.fi-ftb-product-image-upload'],
    ['form.control.key-value', '.fi-ftb-product-attributes'],
    ['form.control.text', '.fi-fo-text-input .fi-input'],
     ['form.field', '.fi-fo-field'],
    ['form.layout.actions', '.fi-ftb-form-actions'],
    ['form.layout.callout', '.fi-ftb-product-callout'],
    ['form.control.select', '.fi-fo-select.fi-fo-select-native .fi-select-input'],
    ['form.control.textarea', '.fi-fo-textarea'],
    ['form.control.toggle-buttons', '.fi-fo-toggle-buttons'],
    ['form.field.help', '.fi-ftb-contact-phone-help'],
    ['form.validation.error', '.fi-fo-field-wrp-error-message'],
    ['navigation.sidebar-label', '.fi-sidebar-item-label'],
    ['navigation.global-search', '.fi-global-search-field .fi-input'],
  ])('discovers the verified MCP text target %s without changing its registry selector contract', (targetId: string, _selector: string): void => {
    const discovery: Record<string, unknown> = buildThemeRelayDiscovery(createThemeRegistry())
    const targets: Array<Record<string, unknown>> = discovery.semantic_targets as Array<Record<string, unknown>>
    const matches: Array<Record<string, unknown>> = targets.filter((entry: Record<string, unknown>): boolean => {
      const target: Record<string, unknown> = entry.target as Record<string, unknown>
      return target.targetId === targetId && target.controlId === 'color' && target.scope === 'global'
    })

    expect(matches).toHaveLength(1)
    expect(matches[0]).toMatchObject({ target: { kind: 'semantic', targetId, controlId: 'color', scope: 'global' }, type: 'color', modes: ['light', 'dark'], actions: ['read', 'preview', 'set', 'reset'] })
  })

  it('uses shared MCP read, preview, reset, and lock operations with independent dark text values', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const initial: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    const target: ModeLinkTarget = { kind: 'semantic', targetId: 'modal.content', controlId: 'color', scope: 'global' }
    const read: (state: ReturnType<typeof createDefaultCurrentThemeState>, mode: 'light' | 'dark') => ReturnType<typeof readThemeRelayTarget> = (state: ReturnType<typeof createDefaultCurrentThemeState>, mode: 'light' | 'dark'): ReturnType<typeof readThemeRelayTarget> => readThemeRelayTarget(state, { schemaVersion: 1, kind: 'theme-intent', action: 'read', target, mode }, registry, 'theme-mcp', 1)
    const lightSet: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target, mode: 'light', value: '#be123c' }), registry)!
    const darkSet: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target, mode: 'dark', value: '#2563eb' }), registry)!
    const darkReset: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'reset', target, mode: 'dark' }), registry)!
    const light: ReturnType<typeof applyThemeRelayIntent> = applyThemeRelayIntent(initial, lightSet, registry)
    const split: ReturnType<typeof applyThemeRelayIntent> = applyThemeRelayIntent(light, darkSet, registry)

    expect(read(split, 'light')).toMatchObject({ effective: '#be123c', provenance: 'explicit' })
    expect(read(split, 'dark')).toMatchObject({ effective: '#2563eb', provenance: 'explicit' })

    const reset: ReturnType<typeof applyThemeRelayIntent> = applyThemeRelayIntent(split, darkReset, registry)
    expect(read(reset, 'dark')).toMatchObject({ effective: '#be123c', provenance: 'explicit' })

    const identity: string | null = modeTargetLockIdentity(reset, target, 'light', registry)
    expect(identity).not.toBeNull()
    const locked: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'lock', target: { kind: 'lock', identity } }), registry)!
    const lockedState: ReturnType<typeof applyThemeRelayIntent> = applyThemeRelayIntent(reset, locked, registry)
    expect((): void => { applyThemeRelayIntent(lockedState, lightSet, registry) }).toThrow('locked')
  })
  it('accepts a validated palette read and rejects malformed or untrusted read targets', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const valid: ReturnType<typeof parseThemeRelayIntent> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'read', target: { kind: 'palette-base', name: 'primary' }, mode: 'dark' }), registry)
    expect(valid).not.toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'read', target: { kind: 'palette', name: 'primary' } }), registry)).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'read', target: { kind: 'raw', selector: '.fi-sidebar', property: 'background-color', unsafe: 'customCss' } }), registry)).toBeNull()
  })
  it('resolves raw, semantic, and border targets to the exact inventory identities', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    state.rawOverrides = [{ selector: '.fi-btn', properties: { color: '#123456' } }]
    state.borderEdges = [{ targetId: 'button.primary', controlId: 'border', edge: 'top', property: 'color', scope: 'global', value: '#123456' }]
    const inventory: ReturnType<typeof buildThemeLockInventory> = buildThemeLockInventory(state, registry)
    const targets: ModeLinkTarget[] = [
      { kind: 'raw' as const, selector: '.fi-btn', property: 'color' as const },
      { kind: 'semantic' as const, targetId: 'button.primary', controlId: 'background', scope: 'global' as const },
      { kind: 'semantic-border' as const, targetId: 'button.primary', edge: 'top' as const, property: 'color' as const, scope: 'global' as const },
    ]
    for (const target of targets) {
      const identity: string | null = modeTargetLockIdentity(state, target, 'light', registry)
      expect(identity).not.toBeNull()
      expect(inventory.some(({ identity: candidate }: { identity: string }): boolean => candidate === identity)).toBe(true)
    }
  })

  it('returns effective value, mode and provenance for a valid read target', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    const intent: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'read', target: { kind: 'palette-base', name: 'primary' }, mode: 'dark' }), registry)!
    const result: ReturnType<typeof readThemeRelayTarget> = readThemeRelayTarget(state, intent, registry, 'theme-1', 4)
    expect(result).toMatchObject({ themeId: 'theme-1', revision: 4, mode: 'dark', effective: expect.any(String), provenance: expect.any(String) })
  })

  it('rejects an invalid batch value before a locked entry can be skipped', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    state.locks.entries.push({ identity: 'foundation.surfaces.page:light', mode: 'light', value: '#ffffff', valueType: 'color', compatibility: 'filament-5.9', source: { kind: 'explicit', path: 'surfaces.page.light' }, integrity: { algorithm: 'SHA-256', digest: 'a'.repeat(64) } })
    const intent: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'apply-values', target: { kind: 'values', changes: [{ identity: 'foundation.surfaces.page:light', value: 'not-a-color' }] } }), registry)!
    expect((): void => { applyThemeRelayIntent(state, intent, registry) }).toThrow('invalid_operation')
  })

  it('fails closed for over-depth, overlong, and non-finite relay values while accepting max depth', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const nested: (depth: number, leaf: unknown) => unknown = (depth: number, leaf: unknown): unknown => depth === 0 ? leaf : [nested(depth - 1, leaf)]
    const intentFor: (value: unknown) => ReturnType<typeof parseThemeRelayIntent> = (value: unknown): ReturnType<typeof parseThemeRelayIntent> => parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'apply-values', target: { kind: 'values', changes: [{ identity: 'foundation.radius:shared', value }] } }), registry)
    expect(intentFor(nested(8, 'lg'))).not.toBeNull()
    expect(intentFor(nested(9, { kind: 'secret', value: 'token' }))).toBeNull()
    expect(intentFor(nested(8, Array.from({ length: 65 }, (): string => 'x')))).toBeNull()
    expect(parseThemeRelayIntent('{"schemaVersion":1,"kind":"theme-intent","action":"apply-values","target":{"kind":"values","changes":[{"identity":"foundation.radius:shared","value":1e309}]}}', registry)).toBeNull()
  })

  it('materializes batch foundation edits with explicit provenance and mode-specific projection', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    const intent: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'apply-values', target: { kind: 'values', changes: [
      { identity: 'foundation.radius:shared', value: 'none' },
      { identity: 'foundation.borderWidth:shared', value: 2 },
      { identity: 'foundation.shadow:shared', value: 'lg' },
      { identity: 'foundation.typography.body:shared', value: { kind: 'custom', name: 'Editorial Sans', family: 'Editorial Sans' } },
      { identity: 'foundation.palettes.primary.shades.500:dark', value: '#123456' },
    ] } }), registry)!
    const candidate: ReturnType<typeof applyThemeRelayIntent> = applyThemeRelayIntent(state, intent, registry)
    expect(candidate.foundations.explicitPaths).toEqual(expect.arrayContaining(['radius', 'borderWidth', 'shadow', 'typography.body', 'palettes.primary.dark.overrides.500']))
    expect(projectFoundations(candidate.foundations, 'dark').mappings.some(({ id, value }: { id: string; value: string | number }): boolean => id === 'palette.primary.shades.500' && value === '#123456')).toBe(true)
    expect(projectFoundations(candidate.foundations, 'light').mappings.some(({ id, value }: { id: string; value: string | number }): boolean => id === 'palette.primary.shades.500' && value === '#123456')).toBe(false)
    expect(candidate.foundations.radius).toBe('none')
    expect(candidate.foundations.borderWidth).toBe(2)
    expect(candidate.foundations.shadow).toBe('lg')
    expect(candidate.foundations.typography.body).toEqual({ kind: 'custom', name: 'Editorial Sans', family: 'Editorial Sans' })
  })

  it.each([
    ['density', 'compact'], ['radius', 'lg'], ['borderWidth', 2], ['shadow', 'lg'], ['typography.body', { kind: 'custom', name: 'Editorial Sans', family: 'Editorial Sans' }], ['spacing.4', 18],
  ] as const)('uses the canonical shared action and effective read for %s', (path: string, value: string | number | Record<string, string>): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    const intent: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'foundation', path }, value }), registry)!
    const candidate: ReturnType<typeof applyThemeRelayIntent> = applyThemeRelayIntent(state, intent, registry)
    expect(candidate.foundations.explicitPaths).toContain(path)
    const readIntent: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'read', target: { kind: 'foundation', path } }), registry)!
    expect(readThemeRelayTarget(candidate, readIntent, registry, 'theme-1', 4)).toMatchObject({ mode: 'shared', effective: value, provenance: 'explicit' })
    expect(parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'foundation', path }, mode: 'dark', value }), registry)).toBeNull()
  })

  it('applies lock metadata intents through the canonical lock registry', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    const locked: ReturnType<typeof applyThemeRelayIntent> = applyThemeRelayIntent(state, { schemaVersion: 1, kind: 'theme-intent', action: 'lock', target: { kind: 'lock', identity: 'foundation.surfaces.page:light' } }, registry)
    expect(locked.locks.entries.map(({ identity }: { identity: string }): string => identity)).toContain('foundation.surfaces.page:light')
  })
  it('parses, applies, and resets the purpose-built top-navigation theme-draft target', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const initial: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    const enabled: ReturnType<typeof parseThemeRelayIntent> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'panel-branding', setting: 'topNavigation' }, value: true }), registry)
    expect(enabled).not.toBeNull()
    const changed: ReturnType<typeof applyThemeRelayIntent> = applyThemeRelayIntent(initial, enabled!, registry)
    expect(changed.branding.topNavigation).toBe(true)
    expect(serializeCanonicalTheme(changed).branding.topNavigation).toBe(true)
    const reset: ReturnType<typeof applyThemeRelayIntent> = applyThemeRelayIntent(changed, { schemaVersion: 1, kind: 'theme-intent', action: 'reset', target: { kind: 'panel-branding', setting: 'topNavigation' } }, registry)
    expect(reset.branding.topNavigation).toBeNull()
  })

  it('rejects malformed, unauthorized, and invalid top-navigation intents before mutation', (): void => {
    const registry = createThemeRegistry()
    const base: Record<string, unknown> = { schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'panel-branding', setting: 'topNavigation' } }
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, value: 'true' }), registry)).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, target: { kind: 'panel-branding', setting: 'sidebar' }, value: true }), registry)).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, target: { kind: 'panel-branding' }, value: true }), registry)).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, action: 'link', value: true }), registry)).toBeNull()
  })

  it('accepts and applies a typed padding set intent through the canonical store action', () => {
    const registry = createThemeRegistry()
    const intent = parseThemeRelayIntent(JSON.stringify({
      schemaVersion: 1,
      kind: 'theme-intent',
      action: 'set',
      target: { kind: 'padding', targetId: 'forms.input', context: { scope: 'component', targetId: 'forms.input' }, edges: { top: '12px', right: 0 } },
    }), registry)

    expect(intent).not.toBeNull()
    const next = applyThemeRelayIntent(createDefaultCurrentThemeState(), intent!, registry)
    expect(next.padding).toEqual([{ scope: 'component', targetId: 'forms.input', edges: { top: '12px', right: 0 } }])
  })

  it('parses typed padding read intents for the MCP read boundary', () => {
    const intent = parseThemeRelayIntent(JSON.stringify({
      schemaVersion: 1,
      kind: 'theme-intent',
      action: 'read',
      target: { kind: 'padding', targetId: 'forms.input', context: { scope: 'component', targetId: 'forms.input' } },
    }), createThemeRegistry())

    expect(intent?.action).toBe('read')
  })

  it('rejects arbitrary selectors in padding relay intents', () => {
    expect(parseThemeRelayIntent(JSON.stringify({
      schemaVersion: 1,
      kind: 'theme-intent',
      action: 'set',
      target: { kind: 'padding', selector: '.fi-btn', property: 'padding-top', value: '1px' },
    }), createThemeRegistry())).toBeNull()
  })

  it('rejects unknown padding targets and unsafe edge values before mutation', () => {
    const registry = createThemeRegistry()
    const base = { schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'padding', targetId: 'forms.input', context: { scope: 'component', targetId: 'forms.input' } } }
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, target: { ...base.target, targetId: 'forms.multiselect', context: { scope: 'component', targetId: 'forms.multiselect' }, edges: { top: '1px' } } }), registry)).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ ...base, target: { ...base.target, edges: { top: 'calc(1px)' } } }), registry)).toBeNull()
  })

  it('rejects malformed intent payloads before any store mutation', () => {
    expect(parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'set' }))).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'raw', selector: 'body', property: 'color' }, mode: 'light', value: '#123456' }))).toBeNull()
  })

  it('applies semantic and raw intents through the typed target domain', () => {
    const state = createDefaultCurrentThemeState()
    const semantic = { kind: 'semantic' as const, targetId: 'button.primary', controlId: 'background', scope: 'global' as const }
    const raw = { kind: 'raw' as const, selector: '.fi-btn', property: 'color' as const }
    const next = applyThemeRelayIntent(state, { schemaVersion: 1, kind: 'theme-intent', action: 'set', target: semantic, mode: 'light', value: '#123456' }, createThemeRegistry())
    const final = applyThemeRelayIntent(next, { schemaVersion: 1, kind: 'theme-intent', action: 'set', target: raw, mode: 'dark', value: '#abcdef' }, createThemeRegistry())
    expect(final.overrides.find((item) => item.targetId === 'button.primary')?.value).toBe('#123456')
    expect(final.rawOverrides[0]?.darkProperties?.color).toBe('#abcdef')
  })

  it('applies and resets semantic border intents through the shared mutation boundary', () => {
    const registry = createThemeRegistry()
    const target = { kind: 'semantic-border' as const, targetId: 'table.container', edge: 'bottom' as const, property: 'width' as const, scope: 'global' as const }
    const set = applyThemeRelayIntent(createDefaultCurrentThemeState(), { schemaVersion: 1, kind: 'theme-intent', action: 'set', target, mode: 'dark', value: 0 }, registry)
    expect(set.borderEdges[0]).toMatchObject({ darkValue: 0 })
    expect(set.borderEdges[0]?.value).toBeUndefined()
    const reset = applyThemeRelayIntent(set, { schemaVersion: 1, kind: 'theme-intent', action: 'reset', target, mode: 'dark' }, registry)
    expect(reset.borderEdges).toEqual([])
  })

  it('applies transparent through the same semantic, foundation, and raw relay validators', () => {
    const registry = createThemeRegistry(); const initial = createDefaultCurrentThemeState()
    const semantic = applyThemeRelayIntent(initial, { schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'semantic', targetId: 'form.product-name', controlId: 'background', scope: 'global' }, mode: 'light', value: 'transparent' }, registry)
    const foundation = applyThemeRelayIntent(semantic, { schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'foundation', path: 'surfaces.page' }, mode: 'dark', value: 'transparent' }, registry)
    const raw = applyThemeRelayIntent(foundation, { schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'raw', selector: '.fi-section', property: 'background-color' }, mode: 'light', value: 'transparent' }, registry)
    expect(raw.overrides.find((item) => item.targetId === 'form.product-name')?.value).toBe('transparent')
    expect(raw.foundations.surfaces.page.dark).toBe('transparent')
    expect(raw.rawOverrides[0]?.properties['background-color']).toBe('transparent')
  })

  it('uses the existing token and palette actions for CRUD and regeneration', () => {
    const registry = createThemeRegistry(); const initial = createDefaultCurrentThemeState()
    const created = applyThemeRelayIntent(initial, { schemaVersion: 1, kind: 'theme-intent', action: 'create-palette', target: { kind: 'user-palette', name: 'brand' }, value: '#123456' }, registry)
    expect(created.foundations.userTokens.palettes.brand?.shades[500]).toBeDefined()
    const updated = applyThemeRelayIntent(created, { schemaVersion: 1, kind: 'theme-intent', action: 'update', target: { kind: 'user-palette', name: 'brand' }, mode: 'dark', value: '#abcdef' }, registry)
    expect(updated.foundations.userTokens.palettes.brand?.base.dark).toBe('#abcdef')
    const originalSurface = updated.foundations.surfaces.page.light
    updated.foundations.surfaces.page.light = 'user.palette.brand.500'
    expect(() => applyThemeRelayIntent(updated, { schemaVersion: 1, kind: 'theme-intent', action: 'remove', target: { kind: 'user-palette', name: 'brand' } }, registry)).toThrow(/referenced/i)
    updated.foundations.surfaces.page.light = originalSurface
    expect(() => applyThemeRelayIntent(updated, { schemaVersion: 1, kind: 'theme-intent', action: 'remove', target: { kind: 'user-palette', name: 'brand' } }, registry)).not.toThrow()
  })

  it('links and unlinks built-in palette targets without losing the domain link record', () => {
    const registry = createThemeRegistry(); const initial = createDefaultCurrentThemeState()
    const linked = applyThemeRelayIntent(initial, { schemaVersion: 1, kind: 'theme-intent', action: 'link', target: { kind: 'palette-base', name: 'primary' }, mode: 'light' }, registry)
    expect(Object.values(linked.modeLinks)).toHaveLength(1)
    const unlinked = applyThemeRelayIntent(linked, { schemaVersion: 1, kind: 'theme-intent', action: 'unlink', target: { kind: 'palette-base', name: 'primary' } }, registry)
    expect(Object.values(unlinked.modeLinks)).toHaveLength(0)
  })

  it('sets foundation mode values and regenerates built-in palette shades through existing actions', () => {
    const registry = createThemeRegistry(); const initial = createDefaultCurrentThemeState()
    const foundation = applyThemeRelayIntent(initial, { schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'foundation', path: 'surfaces.page' }, mode: 'dark', value: '#111827' }, registry)
    expect(foundation.foundations.surfaces.page.dark).toBe('#111827')
    const palette = applyThemeRelayIntent(foundation, { schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'palette-base', name: 'primary' }, mode: 'light', value: '#0f766e' }, registry)
    expect(palette.foundations.palettes.primary.base).toBe('#0f766e')
    expect(palette.foundations.palettes.primary.shades[500]).toBeDefined()
  })

  it('supports user-color link and unlink while rejecting unsupported token resets and invalid values', () => {
    const registry = createThemeRegistry(); let state = createDefaultCurrentThemeState()
    state.foundations.userTokens.colors.accent = { light: '#123456' }
    const linked = applyThemeRelayIntent(state, { schemaVersion: 1, kind: 'theme-intent', action: 'link', target: { kind: 'user-color', name: 'accent' }, mode: 'light' }, registry)
    expect(Object.values(linked.modeLinks)).toHaveLength(1)
    const unlinked = applyThemeRelayIntent(linked, { schemaVersion: 1, kind: 'theme-intent', action: 'unlink', target: { kind: 'user-color', name: 'accent' } }, registry)
    expect(Object.values(unlinked.modeLinks)).toHaveLength(0)
    expect(parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'reset', target: { kind: 'user-color', name: 'accent' } }), registry)).toBeNull()
    expect(() => applyThemeRelayIntent(state, { schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'palette-base', name: 'primary' }, value: 'not-a-color' }, registry)).toThrow()
  })

  it('rejects mismatched token creation targets without mutating the wrong token collection', () => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry(); const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    expect(() => applyThemeRelayIntent(state, { schemaVersion: 1, kind: 'theme-intent', action: 'create-color', target: { kind: 'user-palette', name: 'brand' }, value: '#123456' }, registry)).toThrow(/invalid/i)
    expect(() => applyThemeRelayIntent(state, { schemaVersion: 1, kind: 'theme-intent', action: 'create-palette', target: { kind: 'user-color', name: 'brand' }, value: '#123456' }, registry)).toThrow(/invalid/i)
    expect(state.foundations.userTokens.colors.brand).toBeUndefined()
    expect(state.foundations.userTokens.palettes.brand).toBeUndefined()
  })

  it('rejects malformed palette shades instead of normalizing them to base updates', () => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry(); const state: ReturnType<typeof applyThemeRelayIntent> = applyThemeRelayIntent(createDefaultCurrentThemeState(), { schemaVersion: 1, kind: 'theme-intent', action: 'create-palette', target: { kind: 'user-palette', name: 'brand' }, value: '#123456' }, registry)
    const payload = { schemaVersion: 1 as const, kind: 'theme-intent' as const, action: 'update' as const, target: { kind: 'user-palette' as const, name: 'brand', shade: 999 }, value: '#abcdef' }
    const malformedIntent: Parameters<typeof applyThemeRelayIntent>[1] = JSON.parse(JSON.stringify(payload))
    const paletteCandidate: typeof state.foundations.userTokens.palettes.brand = state.foundations.userTokens.palettes.brand
    if (!paletteCandidate) throw new Error('expected palette fixture')
    const palette: NonNullable<typeof paletteCandidate> = paletteCandidate
    expect(parseThemeRelayIntent(JSON.stringify(payload), registry)).toBeNull()
    expect(parseThemeRelayIntent(JSON.stringify({ ...payload, target: { kind: 'user-palette', name: 'brand', unexpected: true } }), registry)).toBeNull()
    expect(() => applyThemeRelayIntent(state, malformedIntent, registry)).toThrow(/invalid/i)
    expect(palette.base.light).toBe('#123456')
    expect(palette.shades[500]?.light).not.toBe('#abcdef')
  })
})
