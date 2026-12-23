import { describe, expect, it, vi } from 'vitest'

import {
  createDefaultPanelBrandingSettings,
  classifyPanelBrandingSetting,
  validatePanelBrandingSettings,
  panelBrandingWarnings,
} from '@/utils/panel-branding-validation'
import { exportPanelBrandingJson, exportPanelProviderBrandingPhp } from '@/utils/panel-branding-export'
import { createDefaultCurrentThemeState, createDefaultThemeState } from '@/utils/foundation-defaults'
import type { ThemeStateV8 } from '@/models/theme.model'
import type { PanelBrandingSettings } from '@/models/panel-branding.model'
import { setActivePinia, createPinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { migrateVersionedTheme } from '@/utils/theme-import-migrations'
import { createThemeRegistry } from '@/registry/theme-registry'
import { mount } from '@vue/test-utils'
import BrandingSettingsPanel from '@/components/BrandingSettingsPanel.vue'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'

describe('panel branding settings', () => {
  it('migrates V3 state without branding and records undo/reset changes', () => {
    const legacy: Record<string, unknown> = createDefaultThemeState() as Record<string, unknown>
    delete legacy.branding
    localStorage.setItem('ftb-theme', JSON.stringify(legacy))
    setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    expect(store.theme.branding.appName).toBe('Filament Theme Builder')
    store.setBrandingSetting('appName', 'Acme Admin')
    expect(store.theme.branding.appName).toBe('Acme Admin')
    store.undo()
    expect(store.theme.branding.appName).toBe('Filament Theme Builder')
    store.redo()
    store.resetBranding()
    expect(store.theme.branding.appName).toBe('Filament Theme Builder')
  })

  it('provides typed defaults for every supported setting', () => {
    expect(createDefaultPanelBrandingSettings()).toEqual({
      appName: 'Filament Theme Builder',
      lightLogo: null,
      darkLogo: null,
      favicon: null,
      logoHeight: '2.5rem',
      brandTypography: { kind: 'system', name: 'System', family: 'ui-sans-serif, system-ui, sans-serif' },
      contentWidth: '7xl',
      sidebar: 'collapsible',
      topNavigation: null,
      topbar: null,
      explicitSettings: [],
    })
  })

  it('tracks explicit branding settings separately from default values through edit, reset, undo, redo, and persistence', (): void => {
    vi.useFakeTimers()
    localStorage.clear()
    setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setBrandingSetting('appName', 'Filament Theme Builder')
    expect(store.theme.branding.explicitSettings).toEqual(['appName'])
    expect(exportPanelProviderBrandingPhp(store.theme.branding)).toContain("->brandName('Filament Theme Builder')")
    store.resetBrandingSetting('appName')
    expect(store.theme.branding.explicitSettings).toEqual([])
    store.undo()
    expect(store.theme.branding.explicitSettings).toEqual(['appName'])
    store.redo()
    expect(store.theme.branding.explicitSettings).toEqual([])
    store.setBrandingSetting('contentWidth', '5xl')
    expect(store.theme.branding.explicitSettings).toEqual(['contentWidth'])
    expect(serializeCanonicalTheme(store.theme).branding.explicitSettings).toEqual(['contentWidth'])
    vi.advanceTimersByTime(400)
    setActivePinia(createPinia())
    const reloaded: ReturnType<typeof useThemeStore> = useThemeStore()
    expect(reloaded.theme.branding.explicitSettings).toEqual(['contentWidth'])
    reloaded.resetBranding()
    expect(reloaded.theme.branding.explicitSettings).toEqual([])
    vi.useRealTimers()
  })

  it('lets the shared branding component emit an equal-default edit for canonical provenance handling', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(BrandingSettingsPanel, { props: { active: true, branding: createDefaultPanelBrandingSettings(), uploadErrors: {} } })
    await wrapper.get('[aria-label="App name"]').setValue('Filament Theme Builder')
    const emitted: unknown[][] = wrapper.emitted('changeBranding') ?? []
    expect(emitted[emitted.length - 1]?.[0]).toEqual({ setting: 'appName', value: 'Filament Theme Builder' })
  })

  it('rejects unknown branding provenance and migrates legacy branding values as explicit', (): void => {
    const invalid: Record<string, unknown> = { ...createDefaultPanelBrandingSettings(), explicitSettings: ['unknown'] }
    expect(validatePanelBrandingSettings(invalid).valid).toBe(false)
    const legacy: ThemeStateV8 = { ...createDefaultCurrentThemeState(), schemaVersion: 8 }
    delete (legacy.branding as Partial<typeof legacy.branding>).topNavigation
    delete (legacy.branding as Partial<typeof legacy.branding>).topbar
    delete (legacy.branding as Partial<typeof legacy.branding>).explicitSettings
    const migrated: ReturnType<typeof migrateVersionedTheme> = migrateVersionedTheme(legacy, createThemeRegistry())
    expect(migrated.ok).toBe(true)
    if (migrated.ok) expect(migrated.state.branding.explicitSettings).toEqual(['appName', 'lightLogo', 'darkLogo', 'favicon', 'logoHeight', 'brandTypography', 'contentWidth', 'sidebar', 'topNavigation'])
  })

  it('migrates legacy sidebar navigation to explicit top-navigation provenance', (): void => {
    const legacy: ThemeStateV8 = { ...createDefaultCurrentThemeState(), schemaVersion: 8 }
    delete (legacy.branding as Partial<typeof legacy.branding>).topNavigation
    delete (legacy.branding as Partial<typeof legacy.branding>).topbar
    delete (legacy.branding as Partial<typeof legacy.branding>).explicitSettings
    legacy.branding.sidebar = 'top-navigation'
    const topNavigation: ReturnType<typeof migrateVersionedTheme> = migrateVersionedTheme(legacy, createThemeRegistry())
    expect(topNavigation.ok).toBe(true)
    if (topNavigation.ok) {
      expect(topNavigation.state.schemaVersion).toBe(11)
      expect(topNavigation.state.branding.topNavigation).toBe(true)
    }
  })

  it('quarantines invalid legacy sidebar values while preserving every valid legacy mapping', (): void => {
    for (const [sidebar, expected] of [['collapsible', false], ['fully-collapsible', false], ['top-navigation', true]] as const) {
      const legacy: ThemeStateV8 = { ...createDefaultCurrentThemeState(), schemaVersion: 8 }
      delete (legacy.branding as Partial<typeof legacy.branding>).topNavigation
      delete (legacy.branding as Partial<typeof legacy.branding>).topbar
      delete (legacy.branding as Partial<typeof legacy.branding>).explicitSettings
      legacy.branding.sidebar = sidebar
      const result: ReturnType<typeof migrateVersionedTheme> = migrateVersionedTheme(legacy, createThemeRegistry())
      expect(result.ok).toBe(true)
      if (result.ok) expect(result.state.branding.topNavigation).toBe(expected)
    }
    const invalid: ThemeStateV8 = { ...createDefaultCurrentThemeState(), schemaVersion: 8 }
    delete (invalid.branding as Partial<typeof invalid.branding>).topNavigation
    delete (invalid.branding as Partial<typeof invalid.branding>).topbar
    delete (invalid.branding as Partial<typeof invalid.branding>).explicitSettings
    ;(invalid.branding as { sidebar: string }).sidebar = 'invalid'
    expect(migrateVersionedTheme(invalid, createThemeRegistry()).ok).toBe(false)
  })

  it('rejects the new key in legacy validation and validates v9 tri-state values', (): void => {
    const legacy: PanelBrandingSettings = createDefaultPanelBrandingSettings()
    delete (legacy as Partial<typeof legacy>).topNavigation
    delete (legacy as Partial<typeof legacy>).topbar
    delete (legacy as Partial<typeof legacy>).explicitSettings
    expect(validatePanelBrandingSettings({ ...legacy, topNavigation: true }, true).valid).toBe(false)
    expect(validatePanelBrandingSettings(legacy, true).valid).toBe(true)
    expect(validatePanelBrandingSettings({ ...createDefaultPanelBrandingSettings(), topNavigation: 'yes' }).valid).toBe(false)
    expect(validatePanelBrandingSettings({ ...createDefaultPanelBrandingSettings(), topNavigation: false }).valid).toBe(true)
  })

  it('validates safe values and rejects executable or unsupported references', () => {
    const result: ReturnType<typeof validatePanelBrandingSettings> = validatePanelBrandingSettings({
      ...createDefaultPanelBrandingSettings(),
      appName: '<script>alert(1)</script>',
      lightLogo: '../storage/app.php',
    })

    expect(result.valid).toBe(false)
  })

  it('classifies CSS, runtime, and export-only settings without pretending runtime is CSS', () => {
    expect(classifyPanelBrandingSetting('appName')).toBe('runtime-refresh')
    expect(classifyPanelBrandingSetting('lightLogo')).toBe('runtime-refresh')
    expect(classifyPanelBrandingSetting('brandTypography')).toBe('runtime-refresh')
    expect(classifyPanelBrandingSetting('contentWidth')).toBe('runtime-refresh')
    expect(classifyPanelBrandingSetting('sidebar')).toBe('runtime-refresh')
    expect(classifyPanelBrandingSetting('logoHeight')).toBe('css-previewable')
    expect(classifyPanelBrandingSetting('favicon')).toBe('export-only')
  })

  it('exports canonical JSON and native PanelProvider configuration', () => {
    const settings: PanelBrandingSettings = { ...createDefaultPanelBrandingSettings(), appName: 'Acme Admin' }

    expect(JSON.parse(exportPanelBrandingJson(settings))).toEqual({ schemaVersion: 1, branding: settings })
    expect(exportPanelProviderBrandingPhp({ ...settings, explicitSettings: ['appName'] })).toContain("->brandName('Acme Admin')")
    expect(exportPanelProviderBrandingPhp(settings)).not.toContain('->brandLogo(')
    expect(exportPanelProviderBrandingPhp({ ...settings, explicitSettings: ['contentWidth'] })).toContain('Width::SevenExtraLarge')
  })

  it('omits inherited top navigation and preserves explicit booleans in exports', (): void => {
    const inherited: PanelBrandingSettings = createDefaultPanelBrandingSettings()
    expect(exportPanelProviderBrandingPhp(inherited)).not.toContain('topNavigation')
    expect(exportPanelProviderBrandingPhp({ ...inherited, topNavigation: true, explicitSettings: ['topNavigation'] })).toContain('->topNavigation(true)')
    expect(exportPanelProviderBrandingPhp({ ...inherited, topNavigation: false, explicitSettings: ['topNavigation'] })).toContain('->topNavigation(false)')
  })

  it('supports an independent inherited/true/false topbar setting in validation and PHP export', (): void => {
    const inherited: PanelBrandingSettings = createDefaultPanelBrandingSettings()
    expect(inherited.topbar).toBeNull()
    expect(exportPanelProviderBrandingPhp(inherited)).not.toContain('->topbar(')
    expect(exportPanelProviderBrandingPhp({ ...inherited, topbar: true, explicitSettings: ['topbar'] })).toContain('->topbar(true)')
    expect(exportPanelProviderBrandingPhp({ ...inherited, topbar: false, explicitSettings: ['topbar'] })).toContain('->topbar(false)')
    expect(validatePanelBrandingSettings({ ...inherited, topbar: 'false' }).valid).toBe(false)
  })

  it('preserves conflicting navigation choices while reporting a warning', (): void => {
    const settings: PanelBrandingSettings = { ...createDefaultPanelBrandingSettings(), topNavigation: true, topbar: false, explicitSettings: ['topNavigation', 'topbar'] }
    expect(panelBrandingWarnings(settings)).toEqual(['Top navigation may be unavailable while the Filament topbar is hidden.'])
  })

  it('recovers schema-10 branding written before topbar existed without changing provenance', (): void => {
    const legacy: ThemeStateV8 = { ...createDefaultCurrentThemeState(), schemaVersion: 8 }
    delete (legacy.branding as Partial<typeof legacy.branding>).topNavigation
    delete (legacy.branding as Partial<typeof legacy.branding>).topbar
    delete (legacy.branding as Partial<typeof legacy.branding>).explicitSettings
    const migrated: ReturnType<typeof migrateVersionedTheme> = migrateVersionedTheme(legacy, createThemeRegistry())
    expect(migrated.ok).toBe(true)
    if (migrated.ok) expect(migrated.state.branding.topbar).toBeNull()
  })

  it('preserves every schema-10 value and provenance when topbar is absent', (): void => {
    const source: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    ;(source as unknown as { schemaVersion: number }).schemaVersion = 10
    delete (source as unknown as Record<string, unknown>).charts
    source.branding.appName = 'Legacy schema ten'
    source.branding.topNavigation = false
    source.branding.explicitSettings = ['appName', 'topNavigation']
    const expected: PanelBrandingSettings = structuredClone(source.branding)
    delete (source.branding as Partial<typeof source.branding>).topbar
    const migrated: ReturnType<typeof migrateVersionedTheme> = migrateVersionedTheme(source, createThemeRegistry())
    expect(migrated.ok).toBe(true)
    if (migrated.ok) expect(migrated.state.branding).toEqual({ ...expected, topbar: null })
  })

  it('exports explicit asset clears and exact sidebar booleans while preserving inherited settings', (): void => {
    const inherited: PanelBrandingSettings = createDefaultPanelBrandingSettings()
    const cleared: PanelBrandingSettings = {
      ...inherited,
      lightLogo: null,
      darkLogo: null,
      favicon: null,
      sidebar: 'top-navigation',
      explicitSettings: ['lightLogo', 'darkLogo', 'favicon', 'sidebar'],
    }
    const output: string = exportPanelProviderBrandingPhp(cleared)
    expect(output).toContain('->brandLogo(null)')
    expect(output).toContain('->darkModeBrandLogo(null)')
    expect(output).toContain('->favicon(null)')
    expect(output).toContain('->sidebarCollapsibleOnDesktop(false)')
    expect(output).toContain('->sidebarFullyCollapsibleOnDesktop(false)')
    expect(output).not.toContain('->brandLogo()')
    expect(exportPanelProviderBrandingPhp(inherited)).not.toContain('sidebarCollapsibleOnDesktop')
  })

  it('exports a portable consumer snippet with safe PHP, Width enum, asset references, and font guidance', (): void => {
    const settings: PanelBrandingSettings = {
      ...createDefaultPanelBrandingSettings(),
      appName: "O'Reilly \\ Admin",
      lightLogo: 'a'.repeat(64) + '/' + 'b'.repeat(40) + '.png',
      darkLogo: 'c'.repeat(64) + '/' + 'd'.repeat(40) + '.webp',
      favicon: 'e'.repeat(64) + '/' + 'f'.repeat(40) + '.jpg',
      logoHeight: '3rem',
      brandTypography: { kind: 'custom', name: 'Source Sans 3', family: 'Source Sans 3' },
      contentWidth: '5xl',
      sidebar: 'fully-collapsible',
      topNavigation: false,
      explicitSettings: ['appName', 'lightLogo', 'darkLogo', 'favicon', 'logoHeight', 'brandTypography', 'contentWidth', 'sidebar', 'topNavigation'],
    }
    const output: string = exportPanelProviderBrandingPhp(settings)
    expect(output).toContain('use Filament\\Support\\Enums\\Width;')
    expect(output).toContain("->brandName('O\\'Reilly \\\\ Admin')")
    expect(output).toContain("asset('images/branding/aaaaaaaa")
    expect(output).toContain('->maxContentWidth(Width::FiveExtraLarge)')
    expect(output).toContain('https://fonts.googleapis.com/css2?family=Source+Sans+3')
    expect(output).toContain('Load this stylesheet before rendering the Filament panel')
    expect(output).toContain('->topNavigation(false)')
    expect(output).toContain('->sidebarCollapsibleOnDesktop(false)')
    expect(output).toContain('->sidebarFullyCollapsibleOnDesktop(true)')
    expect(output).not.toContain('PanelBrandingSettings')
    expect(output).not.toContain('ftb_branding')
    expect(output).not.toContain('temporary-uploads')
    expect(output).not.toContain('storage_path')
  })
})
