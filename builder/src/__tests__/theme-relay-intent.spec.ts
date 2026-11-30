import { describe, expect, it } from 'vitest'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { applyThemeRelayIntent, parseThemeRelayIntent } from '@/utils/theme-relay-intent'
import { createThemeRegistry } from '@/registry/theme-registry'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'

describe('canonical relay token intents', () => {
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
