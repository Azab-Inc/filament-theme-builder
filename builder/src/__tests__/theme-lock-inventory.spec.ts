import { describe, expect, it } from 'vitest'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { buildThemeLockInventory } from '@/utils/theme-lock-inventory'
import type { ThemeLockInventoryEntry } from '@/models/theme-lock-inventory-entry.model'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { deserializeTheme } from '@/utils/theme-serialization'
import { createThemeRegistry } from '@/registry/theme-registry'
import { canonicalJson } from '@/utils/canonical-json'
import { sha256Hex } from '@/utils/sha256'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeLockOperationResult } from '@/models/theme-lock-operation-result.model'
import { PALETTE_SHADES, type PaletteShade } from '@/models/foundations.model'
import { renderFoundations } from '@/utils/vanilla-css-export-foundations'
import { semanticLockIdentity, resolveThemeLockSnapshot } from '@/utils/theme-lock-adapters'
import type { SemanticRequest } from '@/models/theme-lock-semantic-request.model'
import { renderSemanticOverrides } from '@/utils/vanilla-css-export-semantic-overrides'
import { renderRawOverrides } from '@/utils/vanilla-css-export-raw-overrides'
import { createThemeLock, createThemeLockSync } from '@/utils/theme-locks'
import { validateThemeLocks } from '@/utils/theme-lock-validation'
import { HEAVY_APP_TEST_TIMEOUT, EXTENDED_HEAVY_APP_TEST_TIMEOUT } from './support/heavy-app-timeout'

describe('theme lock inventory', (): void => {
  it('enumerates the complete bounded B1 categories from the canonical theme state', (): void => {
    const entries: ThemeLockInventoryEntry[] = buildThemeLockInventory(createDefaultCurrentThemeState(), createThemeRegistry())
    const categories: Set<string> = new Set(entries.map(({ category }: ThemeLockInventoryEntry): string => category))
    expect(entries.length).toBeGreaterThan(100)
    expect([...categories]).toEqual(expect.arrayContaining(['foundation', 'semantic', 'icon', 'branding', 'runtime']))
    expect(entries.some(({ identity }: ThemeLockInventoryEntry): boolean => identity === 'foundation.palettes.primary.shades.500:light')).toBe(true)
    expect(entries.some(({ identity }: ThemeLockInventoryEntry): boolean => identity === 'foundation.surfaces.page:light')).toBe(true)
  })

  it('keeps light and dark targets independent and canonicalizes aliases to one identity', (): void => {
    const entries: ThemeLockInventoryEntry[] = buildThemeLockInventory(createDefaultCurrentThemeState(), createThemeRegistry())
    const pageEntries: ThemeLockInventoryEntry[] = entries.filter(({ identity }: ThemeLockInventoryEntry): boolean => /^foundation\.surfaces\.page:(light|dark)$/.test(identity))
    expect(pageEntries.map(({ identity }: ThemeLockInventoryEntry): string => identity).sort()).toEqual(['foundation.surfaces.page:light', 'foundation.surfaces.page:dark'].sort())
    expect(new Set(entries.map(({ identity }: ThemeLockInventoryEntry): string => identity)).size).toBe(entries.length)
    expect(entries.filter(({ identity }: ThemeLockInventoryEntry): boolean => identity.includes('primary')).map(({ identity }: ThemeLockInventoryEntry): string => identity).filter((identity: string): boolean => identity.includes('colors.primary'))).toHaveLength(0)
  })

  it('discovers unresolved registry controls without creating an actionable fake lock', async (): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const identity: string = semanticLockIdentity({ targetId: 'form.product-name', controlId: 'background', scope: 'global', mode: 'light' }, 'light')
    const entry: ThemeLockInventoryEntry | undefined = buildThemeLockInventory(store.theme as unknown as ThemeStateCurrent, createThemeRegistry()).find((candidate: ThemeLockInventoryEntry): boolean => candidate.identity === identity)
    expect(entry).toMatchObject({ identity, resolution: 'unresolved' })
    expect(entry?.value).toBeUndefined()
    await expect(store.lockValue(identity)).resolves.toMatchObject({ ok: false, error: 'resolution-failed', skipped: [{ identity, reason: 'unresolved' }] })
  })

  it('covers every registry control at global, component, variant, and state scopes', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const identities: Set<string> = new Set(buildThemeLockInventory(createDefaultCurrentThemeState(), registry).map((entry: ThemeLockInventoryEntry): string => entry.identity))
    for (const entry of registry.entries) for (const control of entry.controls) {
      const componentId: string = entry.id.split('.')[0] ?? entry.id
      const contexts: SemanticRequest[] = [
        { targetId: entry.id, controlId: control.id, scope: 'global', mode: 'light' },
        { targetId: entry.id, controlId: control.id, scope: 'component', componentId, mode: 'light' },
        ...entry.variants.map((variantId: string): SemanticRequest => ({ targetId: entry.id, controlId: control.id, scope: 'variant', componentId, variantId, mode: 'light' })),
        ...entry.variants.flatMap((variantId: string): SemanticRequest[] => entry.states.map((stateId: string): SemanticRequest => ({ targetId: entry.id, controlId: control.id, scope: 'state', componentId, variantId, stateId, mode: 'light' }))),
      ]
      for (const context of contexts) {
        const identity: string = semanticLockIdentity(context, 'light')
        expect(identities.has(identity), `${entry.id}/${control.id}/${context.scope}`).toBe(true)
      }
    }
  })

  it('keeps registry primary semantic values independent between light and dark inventory modes', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    state.colors.primary = '#111111'
    state.foundations.palettes.primary.base = '#111111'
    state.foundations.palettes.primary.dark = { base: '#eeeeee' }
    const entries: ThemeLockInventoryEntry[] = buildThemeLockInventory(state, createThemeRegistry())
    const lightIdentity: string = semanticLockIdentity({ targetId: 'button.primary', controlId: 'background', scope: 'global', mode: 'light' }, 'light')
    const darkIdentity: string = semanticLockIdentity({ targetId: 'button.primary', controlId: 'background', scope: 'global', mode: 'dark' }, 'dark')
    expect(entries.find((entry: ThemeLockInventoryEntry): boolean => entry.identity === lightIdentity)?.value).toBe('#111111')
    expect(entries.find((entry: ThemeLockInventoryEntry): boolean => entry.identity === darkIdentity)?.value).toBe('#eeeeee')
  })

  it.each([
    { scope: 'global' as const },
    { scope: 'component' as const, componentId: 'button' },
    { scope: 'variant' as const, componentId: 'button', variantId: 'primary' },
    { scope: 'state' as const, componentId: 'button', variantId: 'primary', stateId: 'hover' },
  ])('locks semantic %s tuple through inheritance and export', async (context: Omit<SemanticRequest, 'targetId' | 'controlId' | 'mode'>): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const request: SemanticRequest = { targetId: 'button.primary', controlId: 'background', ...context, mode: 'light' }
    store.setOverride({ targetId: request.targetId, controlId: request.controlId, scope: request.scope, value: '#123456', ...(request.componentId === undefined ? {} : { componentId: request.componentId }), ...(request.variantId === undefined ? {} : { variantId: request.variantId }), ...(request.stateId === undefined ? {} : { stateId: request.stateId }) })
    const identity: string = semanticLockIdentity(request, 'light')
    const inventory: ThemeLockInventoryEntry[] = buildThemeLockInventory(store.theme as unknown as ThemeStateCurrent, registry)
    expect(inventory.some((entry: ThemeLockInventoryEntry): boolean => entry.identity === identity), inventory.map((entry: ThemeLockInventoryEntry): string => entry.identity).filter((entry: string): boolean => entry.includes('button%2Eprimary')).join(',')).toBe(true)
    expect(resolveThemeLockSnapshot(store.theme as unknown as ThemeStateCurrent, identity, registry)?.value).toBe('#123456')
    const rawRecord: Awaited<ReturnType<typeof createThemeLock>> = await createThemeLock(store.theme as unknown as ThemeStateCurrent, identity, registry)
    expect(rawRecord).not.toBeNull()
    expect(validateThemeLocks({ version: 1, entries: rawRecord ? [rawRecord] : [] }, store.theme as unknown as ThemeStateCurrent, registry)).toBeNull()
    const lockResult: ThemeLockOperationResult = await store.lockValue(identity)
    expect(lockResult.ok, JSON.stringify(lockResult)).toBe(true)
    store.setOverride({ targetId: 'button.primary', controlId: 'background', scope: 'global', value: '#abcdef' })
    const snapshot: ReturnType<typeof resolveThemeLockSnapshot> = resolveThemeLockSnapshot(store.theme as unknown as ThemeStateCurrent, identity, registry)
    expect(snapshot?.value).toBe('#123456')
    const errors: string[] = []
    expect(renderSemanticOverrides(store.theme as unknown as ThemeStateCurrent, errors)).toContain('#123456')
    expect(errors).toEqual([])
  })

  it('resolves inherited semantic scopes without requiring irrelevant context fields', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    state.overrides.push({ targetId: 'button.primary', controlId: 'background', scope: 'variant', componentId: 'button', variantId: 'primary', value: '#123456' })
    const identity: string = semanticLockIdentity({ targetId: 'button.primary', controlId: 'background', scope: 'state', componentId: 'button', variantId: 'primary', stateId: 'hover', mode: 'light' }, 'light')
    expect(resolveThemeLockSnapshot(state, identity, registry)?.value).toBe('#123456')
    expect(buildThemeLockInventory(state, registry).find((entry: ThemeLockInventoryEntry): boolean => entry.identity === identity)?.value).toBe('#123456')
  })

  it('fails closed when a CSS variable cannot be resolved for a lock snapshot', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    state.foundations.surfaces.page.light = 'var(--unknown-surface)'
    expect(resolveThemeLockSnapshot(state, 'foundation.surfaces.page:light', registry)).toBeNull()
  })

  it('locks raw properties by selector context while unrelated properties remain editable', async (): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    store.setRawOverride('.fi-btn', 'color', '#123456', 'light')
    store.setRawOverride('.fi-btn; color:red', 'color', '#ffffff', 'light')
    expect(store.theme.rawOverrides.some((entry: ThemeStateCurrent['rawOverrides'][number]): boolean => entry.selector.includes(';'))).toBe(false)
    expect((await store.lockValue('theme.raw.00000000000000000000000000000000.color:light')).ok).toBe(false)
    const initial: ThemeLockInventoryEntry[] = buildThemeLockInventory(store.theme as unknown as ThemeStateCurrent, registry)
    const identity: string = initial.find((entry: ThemeLockInventoryEntry): boolean => entry.category === 'raw' && entry.identity.endsWith('.color:light'))?.identity ?? ''
    expect(identity).not.toBe('')
    expect((await store.lockValue(identity)).ok).toBe(true)
    store.setRawOverride('.fi-btn', 'color', '#abcdef', 'light')
    store.setRawOverride('.fi-btn', 'background-color', '#fedcba', 'light')
    expect(resolveThemeLockSnapshot(store.theme as unknown as ThemeStateCurrent, identity, registry)?.value).toBe('#123456')
    expect(store.theme.rawOverrides.find((entry: ThemeStateCurrent['rawOverrides'][number]): boolean => entry.selector === '.fi-btn')?.properties['background-color']).toBe('#fedcba')
    const rawErrors: string[] = []
    expect(renderRawOverrides(store.theme as unknown as ThemeStateCurrent, rawErrors)).toContain('#123456')
    expect(rawErrors).toEqual([])
    store.resetRawProperty('.fi-btn', 'color', 'light')
    expect(resolveThemeLockSnapshot(store.theme as unknown as ThemeStateCurrent, identity, registry)?.value).toBe('#123456')
  }, HEAVY_APP_TEST_TIMEOUT)

  it('reinstates a deleted locked unique assignment without aggregating unrelated assignments', async (): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const id: string = store.enableUniqueElementId('.fi-btn', 0)
    const identity: string = `theme.uniqueElementIds.${id}:shared`
    expect((await store.lockValue(identity)).ok).toBe(true)
    store.enableUniqueElementId('.fi-input', 0)
    store.disableUniqueElementId('.fi-btn', 0)
    expect(store.theme.uniqueElementIds?.some((entry: NonNullable<ThemeStateCurrent['uniqueElementIds']>[number]): boolean => entry.id === id)).toBe(true)
    expect(store.theme.uniqueElementIds).toHaveLength(2)
    expect(resolveThemeLockSnapshot(store.theme as unknown as ThemeStateCurrent, identity, registry)?.value).toBe(id)
  })

  it('freezes all eleven shades independently in both modes with distinct dark values', async (): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setPrimaryColor('#101010', 'dark')
    expect(store.theme.foundations.palettes.primary.dark?.base).toBe('#101010')
    const frozenByMode: Record<'light' | 'dark', Record<number, string>> = {
      light: Object.fromEntries(PALETTE_SHADES.map((shade: PaletteShade): [number, string] => [shade, store.resolveFoundation('light').palettes.primary.shades[shade] ?? ''])),
      dark: Object.fromEntries(PALETTE_SHADES.map((shade: PaletteShade): [number, string] => [shade, store.resolveFoundation('dark').palettes.primary.shades[shade] ?? ''])),
    }
    for (const mode of ['light', 'dark'] as const) for (const shade of PALETTE_SHADES) {
      const lock: ThemeLockOperationResult = await store.lockValue(`foundation.palettes.primary.shades.${shade}:${mode}`)
      expect(lock.ok).toBe(true)
    }
    store.setPrimaryColor('#111111', 'light')
    store.setPrimaryColor('#eeeeee', 'dark')
    for (const mode of ['light', 'dark'] as const) for (const shade of PALETTE_SHADES) expect(store.resolveFoundation(mode).palettes.primary.shades[shade]).toBe(frozenByMode[mode][shade])
    const projectedTheme: ThemeStateCurrent = JSON.parse(JSON.stringify(store.theme)) as ThemeStateCurrent
    expect(renderFoundations(projectedTheme, 'light')).toContain(`--ftb-palette-primary-500: ${frozenByMode.light[500]}`)
    const frozenDark500: (typeof store.theme.locks.entries)[number]['value'] | undefined = store.theme.locks.entries.find(({ identity }: (typeof store.theme.locks.entries)[number]): boolean => identity === 'foundation.palettes.primary.shades.500:dark')?.value
    expect(renderFoundations(projectedTheme, 'dark')).toContain(`--ftb-palette-primary-500: ${frozenDark500}`)
  }, EXTENDED_HEAVY_APP_TEST_TIMEOUT)

  it('locks dynamically-created user colors by token identity without affecting peers', async (): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    expect(store.createUserColor('accent', '#123456').ok).toBe(true)
    expect(store.createUserColor('muted', '#654321').ok).toBe(true)
    const identity: string = 'foundation.userTokens.colors.accent:light'
    expect(buildThemeLockInventory(store.theme as unknown as ThemeStateCurrent, createThemeRegistry()).some((entry: ThemeLockInventoryEntry): boolean => entry.identity === identity)).toBe(true)
    expect((await store.lockValue(identity)).ok).toBe(true)
    store.updateUserToken('accent', '#abcdef', 'light')
    store.updateUserToken('muted', '#fedcba', 'light')
    expect(resolveThemeLockSnapshot(store.theme as unknown as ThemeStateCurrent, identity, createThemeRegistry())?.value).toBe('#123456')
    expect(store.theme.foundations.userTokens.colors.muted?.light).toBe('#fedcba')
  })

  it('locks a generated user palette shade independently across light and dark values', async (): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    expect(store.createUserPalette('secondary', '#123456').ok).toBe(true)
    const identity: string = 'foundation.userTokens.palettes.secondary.shades.500:light'
    expect(buildThemeLockInventory(store.theme as unknown as ThemeStateCurrent, createThemeRegistry()).some((entry: ThemeLockInventoryEntry): boolean => entry.identity === identity)).toBe(true)
    const before: string | undefined = store.theme.foundations.userTokens.palettes.secondary?.shades[500]?.light
    expect((await store.lockValue(identity)).ok).toBe(true)
    store.updateUserToken('secondary', '#abcdef', 'light')
    store.updateUserToken('secondary', '#fedcba', 'dark')
    expect(resolveThemeLockSnapshot(store.theme as unknown as ThemeStateCurrent, identity, createThemeRegistry())?.value).toBe(before)
    expect(store.theme.foundations.userTokens.palettes.secondary?.shades[500]?.dark).not.toBe(before)
  })

  it('rejects unknown and deeply nested lock payloads even with recomputed integrity', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    let value: Record<string, unknown> = { s: 1 }
    for (const key of ['r', 'q', 'z', 'y', 'x', 'value', 'deeper', 'value', 'nested']) value = { [key]: value }
    const entry: Record<string, unknown> = { identity: 'theme.locks:shared', mode: 'shared', value, valueType: 'composite', compatibility: 'filament-5.9', source: { kind: 'native', path: 'locks' } }
    const payload: Record<string, unknown> = { ...entry, integrity: { algorithm: 'SHA-256', digest: sha256Hex(canonicalJson(entry)) } }
    expect(deserializeTheme({ ...state, locks: { version: 1, entries: [payload] } }, createThemeRegistry())).toMatchObject({ valid: false })
  })

  it('rejects stale self-consistent lock metadata against the current descriptor', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const identity: string = 'foundation.density:shared'
    const lock: ReturnType<typeof createThemeLockSync> = createThemeLockSync(state, identity, registry)
    expect(lock).not.toBeNull()
    state.foundations.density = 'spacious'
    const stale: Record<string, unknown> = { ...lock!, value: 'compact' }
    const payload: Record<string, unknown> = { ...stale, integrity: { algorithm: 'SHA-256', digest: sha256Hex(canonicalJson(stale)) } }
    expect(validateThemeLocks({ version: 1, entries: [payload] }, state, registry)).toMatch(/does not match/)
  })
})
