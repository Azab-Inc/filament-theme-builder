import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { createThemeRegistry } from '@/registry/theme-registry'
import { buildThemeLockInventory } from '@/utils/theme-lock-inventory'
import { resolveThemeLockSnapshot } from '@/utils/theme-lock-adapters'
import { exportVanillaCss } from '@/utils/vanilla-css-export'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeLockInventoryEntry } from '@/models/theme-lock-inventory-entry.model'
import type { PanelBrandingSetting, PanelBrandingSettings } from '@/models/panel-branding.model'
import type { FontChoice } from '@/models/foundations.model'
import { validatePanelBrandingSettings } from '@/utils/panel-branding-validation'

const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
const lightAsset: string = `${'a'.repeat(64)}/${'b'.repeat(40)}.png`
const darkAsset: string = `${'c'.repeat(64)}/${'d'.repeat(40)}.png`
type IconCase = { identity: string; set: (store: ReturnType<typeof useThemeStore>) => void; value: string }
type BrandingCase = { setting: PanelBrandingSetting; value: string | boolean; identity: string }

describe('theme lock runtime and composite adapters', (): void => {
  it.each([
    { identity: 'theme.icons.pack:shared', set: (store: ReturnType<typeof useThemeStore>): void => store.setIconPack('solid'), value: 'solid' },
    { identity: 'theme.icons.overrides.products:shared', set: (store: ReturnType<typeof useThemeStore>): void => store.setSemanticResourceIcon('products', 'heroicon-o-star'), value: 'heroicon-o-star' },
  ])('locks icon pack/resource references through canonical actions', async ({ identity, set, value }: IconCase): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    set(store)
    const entry: ThemeLockInventoryEntry | undefined = buildThemeLockInventory(store.theme as unknown as ThemeStateCurrent, registry).find((candidate: ThemeLockInventoryEntry): boolean => candidate.identity === identity)
    expect(entry?.identity).toBe(identity)
    expect((await store.lockValue(identity)).ok).toBe(true)
    set(store)
    expect(resolveThemeLockSnapshot(store.theme as unknown as ThemeStateCurrent, identity, registry)?.value).toBe(value)
    expect(store.unlockValue(identity).ok).toBe(true)
  })

  it.each([
    { setting: 'appName' as const, value: 'Acme', identity: 'theme.branding.appName:shared' },
    { setting: 'topNavigation' as const, value: true, identity: 'theme.branding.topNavigation:shared' },
    { setting: 'topNavigation' as const, value: false, identity: 'theme.branding.topNavigation:shared' },
    { setting: 'lightLogo' as const, value: lightAsset, identity: 'theme.branding.lightLogo:shared' },
    { setting: 'darkLogo' as const, value: darkAsset, identity: 'theme.branding.darkLogo:shared' },
  ])('locks branding field %s without locking metadata', async ({ setting, value, identity }: BrandingCase): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setBrandingSetting(setting as PanelBrandingSetting, value as PanelBrandingSettings[PanelBrandingSetting])
    expect(validatePanelBrandingSettings(store.theme.branding).valid).toBe(true)
    expect(store.theme.branding[setting]).toBe(value)
    expect(buildThemeLockInventory(store.theme as unknown as ThemeStateCurrent, registry).some((entry: ThemeLockInventoryEntry): boolean => entry.identity === identity)).toBe(true)
    expect(buildThemeLockInventory(store.theme as unknown as ThemeStateCurrent, registry).some((entry: ThemeLockInventoryEntry): boolean => entry.identity.includes('explicitSettings'))).toBe(false)
    expect((await store.lockValue(identity)).ok).toBe(true)
    store.resetBrandingSetting(setting)
    expect(resolveThemeLockSnapshot(store.theme as unknown as ThemeStateCurrent, identity, registry)?.value).toBe(value)
  })

  it.each([
    ['body', 'Inter'], ['heading', 'Roboto'], ['mono', 'JetBrains Mono'],
  ])('locks typography composite %s as one editable field', async (field: string, family: string): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setFoundation(`typography.${field}`, { kind: 'custom', name: family, family })
    const identity: string = `foundation.typography.${field}:shared`
    expect(buildThemeLockInventory(store.theme as unknown as ThemeStateCurrent, registry).some((entry: ThemeLockInventoryEntry): boolean => entry.identity === identity)).toBe(true)
    expect(buildThemeLockInventory(store.theme as unknown as ThemeStateCurrent, registry).filter((entry: ThemeLockInventoryEntry): boolean => entry.identity.startsWith(`foundation.typography.${field}.`))).toHaveLength(0)
    expect((await store.lockValue(identity)).ok).toBe(true)
    store.setFoundation(`typography.${field}`, { kind: 'system', name: 'System', family: 'system-ui' })
    expect(resolveThemeLockSnapshot(store.theme as unknown as ThemeStateCurrent, identity, registry)?.value).toMatchObject({ family })
  })

  it('locks whole brandTypography composite and keeps CSS export stable', async (): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const brandTypography: FontChoice = { kind: 'custom', name: 'Brand Sans', family: 'Brand Sans' }
    store.setBrandingSetting('brandTypography', brandTypography)
    expect(validatePanelBrandingSettings(store.theme.branding).valid).toBe(true)
    expect(store.theme.branding.brandTypography).toEqual(brandTypography)
    const identity: string = 'theme.branding.brandTypography:shared'
    expect((await store.lockValue(identity)).ok).toBe(true)
    store.resetBrandingSetting('brandTypography')
    const errors: string[] = []
    expect(exportVanillaCss(store.theme as unknown as ThemeStateCurrent).errors).toEqual(errors)
    expect(resolveThemeLockSnapshot(store.theme as unknown as ThemeStateCurrent, identity, registry)?.value).toMatchObject({ family: 'Brand Sans' })
  })
})
