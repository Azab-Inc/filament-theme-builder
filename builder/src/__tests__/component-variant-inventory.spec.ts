import { describe, expect, it } from 'vitest'
import { createThemeRegistry, validateRegistry } from '@/registry/theme-registry'
import type { RegistryEntry, RegistryControl } from '@/models/theme-registry.model'
import type { ComponentInventoryEntry } from '@/models/component-inventory-entry.model'
import type { CoverageManifestEntry } from '@/models/coverage-manifest-entry.model'
import type { ResolveRequest } from '@/models/theme.model'
import { COVERAGE_INVENTORY_IDS } from '@/registry/coverage-manifest-catalog'
import { declaredComponentCoverage, resolveComponentAcceptance } from '@/registry/component-inventory'
import declarations from '@/registry/component-inventory.json'
import { loadCoverageManifest } from '@/utils/coverage-manifest-source'
import { renderSemanticOverrides } from '@/utils/vanilla-css-export-semantic-overrides'
import { createThemeState, resetThemeStateTest } from './theme-state-test-helpers'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

describe('component variant inventory', (): void => {
  resetThemeStateTest()

  it('exposes the installed tooltip roots consistently to raw and runtime inventory consumers', (): void => {
    const raw: typeof declarations[number] | undefined = declarations.find((row: typeof declarations[number]): boolean => row.id === 'support.tooltip')
    const rendered: ComponentInventoryEntry | undefined = createThemeRegistry().inventory.find((row: ComponentInventoryEntry): boolean => row.id === 'support.tooltip')
    expect(raw?.declaredRoots).toBe('`.tippy-box`, `.tippy-arrow`')
    expect(rendered?.declaredRoots).toBe(raw?.declaredRoots)
    expect(rendered?.selectors).toEqual(['.tippy-box', '.tippy-arrow'])
  })

  it('pins every declared root, variant axis and state to the approved spec artifact', (): void => {
    expect((): void => { execFileSync(process.execPath, ['scripts/component-inventory-sync.mjs', '--check'], { cwd: resolve(process.cwd(), '..') }) }).not.toThrow()
  })

  it('represents the entire finite inventory without claiming missing renderer support', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    expect(registry).toHaveProperty('inventory')
    expect(registry.inventory.map(({ id }: ComponentInventoryEntry): string => id)).toEqual(COVERAGE_INVENTORY_IDS)
    expect(registry.inventory.find(({ id }: ComponentInventoryEntry): boolean => id === 'dashboard.chart.series')).toMatchObject({
      coverageStatus: 'partial', selectors: ['.fi-wi-chart'], mechanism: ['renderer'], acceptance: 'verified',
    })
    expect(registry.inventory.every(({ gap }: ComponentInventoryEntry): boolean => gap.length > 0)).toBe(true)
  })

  it('maps manifest dispositions onto component inventory acceptance levels', (): void => {
    expect(resolveComponentAcceptance({ id: 'navigation.tenant-menu', status: 'not-applicable' }, ['css'])).toBe('open')
    expect(resolveComponentAcceptance({ id: 'dashboard.chart.series', status: 'partial' }, ['renderer'])).toBe('open')
    expect(resolveComponentAcceptance({ id: 'dashboard.chart.series', status: 'supported' }, ['renderer'])).toBe('verified')
    expect(resolveComponentAcceptance({ id: 'form.field', status: 'partial' }, ['css'])).toBe('open')
    expect(resolveComponentAcceptance({ id: 'form.layout.flex', status: 'supported' }, ['css'])).toBe('open')
    expect(resolveComponentAcceptance({ id: 'form.layout.flex', status: 'supported' }, ['css'], declaredComponentCoverage('form.layout.flex'))).toBe('open')
  })

  it('declares the approved variant and state metadata on batch-A registry entries', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const manifest: ReturnType<typeof loadCoverageManifest>['manifest'] = loadCoverageManifest().manifest
    const supportedRows: CoverageManifestEntry[] = manifest.entries.filter((entry: CoverageManifestEntry): boolean => entry.status === 'supported' && !['dashboard.chart.series', 'dashboard.chart.axes', 'dashboard.chart.legend'].includes(entry.id))
    supportedRows.forEach((row: CoverageManifestEntry): void => {
      const required: { variants: readonly string[]; states: readonly string[] } = declaredComponentCoverage(row.id)
      const owners: RegistryEntry[] = registry.entries.filter((entry: RegistryEntry): boolean => row.registryRefs.includes(entry.id))
      const variants: Set<string> = new Set<string>(owners.flatMap((entry: RegistryEntry): readonly string[] => entry.variants))
      const states: Set<string> = new Set<string>(owners.flatMap((entry: RegistryEntry): readonly string[] => entry.states))
      required.variants.forEach((variant: string): void => { expect(variants.has(variant), `${row.id}.${variant}`).toBe(true) })
      required.states.forEach((state: string): void => { expect(states.has(state), `${row.id}:${state}`).toBe(true) })
    })
  })

  it('declares batch-B form and support metadata and resolves supported acceptance', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    expect(registry.entries.filter((entry: RegistryEntry): boolean => entry.id.startsWith('support.')).map((entry: RegistryEntry): string => entry.id)).toEqual([
      'support.avatar', 'support.badge', 'support.breadcrumbs', 'support.dropdown', 'support.icon', 'support.icon-button', 'support.input', 'support.link', 'support.loading-indicator', 'support.loading-section', 'support.pagination', 'support.tooltip',
    ])
    const batch: readonly CoverageManifestEntry[] = loadCoverageManifest().manifest.entries.filter((row: CoverageManifestEntry): boolean => ['forms','support'].includes(row.family))
    expect(batch).toHaveLength(43)
    for (const row of batch) {
      const item: ComponentInventoryEntry | undefined = registry.inventory?.find((entry: ComponentInventoryEntry): boolean => entry.id === row.id)
      expect(item?.acceptance,row.id).toBe(row.status === 'not-applicable' ? 'not-applicable' : 'verified')
      expect(item?.selectors.length,row.id).toBeGreaterThan(0)
    }
    expect(resolveComponentAcceptance({ id: 'support.button', status: 'not-applicable' }, ['css'])).toBe('not-applicable')
  })

  it('requires explicit coverage metadata and declares only verified CSS control projections', (): void => {
    const entries: readonly RegistryEntry[] = createThemeRegistry().entries
    expect(entries.every((entry: RegistryEntry): boolean => Boolean(entry.coverageStatus))).toBe(true)
    expect(entries.flatMap(({ controls }: RegistryEntry): readonly RegistryControl[] => controls).every((control: RegistryControl): boolean => (control.controlKind === 'css' || control.controlKind === 'css-variable') && control.supportLevel === 'verified')).toBe(true)
    const entry: RegistryEntry = entries[0]!
    expect((): void => { validateRegistry([{ ...entry, coverageStatus: undefined }]) }).toThrow(/coverage/i)
    expect((): void => { validateRegistry([{ ...entry, selectors: [...entry.selectors, entry.selectors[0]!] }]) }).toThrow(/duplicate.*selector/i)
    expect((): void => { validateRegistry([entry, { ...entry, id: 'test.duplicate-selector', paddingTargets: [] }]) }).toThrow(/duplicate.*selector/i)
    expect((): void => { validateRegistry([{ ...entry, variantSelectors: { unknown: '.fi-btn' } }]) }).toThrow(/unknown.*variant/i)
    expect((): void => { validateRegistry([{ ...entry, stateSelectors: { unknown: ':hover' } }]) }).toThrow(/unknown.*state/i)
    expect((): void => { validateRegistry([{ ...entry, controls: [{ id: 'chart-type', valueType: 'string', controlKind: 'renderer', supportLevel: 'verified', projection: ['export-css'] }] }]) }).toThrow(/cannot emit CSS/i)
  })

  it('orders equal-specificity component and global declarations by inheritance, not alphabetically', (): void => {
    const store: ReturnType<typeof createThemeState> = createThemeState()
    store.setOverride({ targetId: 'button.primary', controlId: 'color', scope: 'global', value: '#111111' })
    store.setOverride({ targetId: 'button.primary', controlId: 'color', scope: 'component', componentId: 'button', value: '#222222' })
    const snapshot: ThemeStateCurrent = JSON.parse(JSON.stringify(store.theme)) as ThemeStateCurrent
    const css: string = renderSemanticOverrides(snapshot, [])
    expect(css.indexOf('color: #111111')).toBeLessThan(css.indexOf('color: #222222'))
  }, 30_000)

  it('projects an outlined variant to its own selector rather than its target default', (): void => {
    const store: ReturnType<typeof createThemeState> = createThemeState()
    store.setOverride({ targetId: 'button.primary', controlId: 'background', scope: 'variant', componentId: 'button', variantId: 'secondary', value: '#123456' })
    const errors: string[] = []
    const snapshot: ThemeStateCurrent = JSON.parse(JSON.stringify(store.theme)) as ThemeStateCurrent
    const css: string = renderSemanticOverrides(snapshot, errors)
    expect(errors).toEqual([])
    expect(css).toContain('.fi-btn.fi-outlined { background-color: #123456')
    expect(css).not.toContain('.fi-btn.fi-color-primary { background-color: #123456')
  })

  it('keeps variant/state dark edits and resets sparse and isolated', (): void => {
    const store: ReturnType<typeof createThemeState> = createThemeState()
    const target: ResolveRequest = { targetId: 'button.primary', controlId: 'color', componentId: 'button', variantId: 'secondary' }
    store.setOverride({ ...target, scope: 'component', variantId: undefined, value: '#111111' })
    store.setOverride({ ...target, scope: 'variant', value: '#223344' })
    store.setOverride({ ...target, scope: 'variant', value: '#aabbcc', mode: 'dark' })
    store.setOverride({ ...target, scope: 'state', stateId: 'hover', value: '#445566', mode: 'dark' })
    store.resetOverride({ ...target, mode: 'dark' })
    expect(store.resolve({ ...target, mode: 'light' })).toMatchObject({ value: '#223344', source: 'variant' })
    expect(store.resolve({ ...target, mode: 'dark' })).toMatchObject({ value: '#223344', source: 'variant' })
    expect(store.resolve({ ...target, stateId: 'hover', mode: 'dark' })).toMatchObject({ value: '#445566', source: 'state' })
    const before: string = JSON.stringify(store.theme)
    store.setOverride({ ...target, scope: 'variant', variantId: 'unknown', value: '#ffffff' })
    expect(JSON.stringify(store.theme)).toBe(before)
  }, 30_000)
})
