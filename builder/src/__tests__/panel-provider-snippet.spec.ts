import { describe, expect, it } from 'vitest'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { exportPanelProviderSnippetPhp } from '@/utils/panel-provider-snippet'
import type { ThemeStateCurrent } from '@/models/theme.model'

describe('PanelProvider snippet export', (): void => {
  it('states that no PanelProvider changes are required for a default CSS-only draft', (): void => {
    const output: string = exportPanelProviderSnippetPhp(createDefaultCurrentThemeState())
    expect(output).toContain('No PanelProvider method changes are required')
    expect(output).toContain('recommended for existing applications')
    expect(output).not.toContain('->brandName(')
    expect(output).not.toContain('->icons(')
    expect(output).not.toContain('use Filament\\Support\\Enums\\Width;')
  })

  it('exports only configured branding and icon method calls with required imports and explicit booleans', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    const lightLogo: string = `${'a'.repeat(64)}/${'b'.repeat(40)}.png`
    theme.branding = {
      ...theme.branding,
      appName: "O'Reilly \\ Admin",
      lightLogo,
      logoHeight: '3rem',
      brandTypography: { kind: 'custom', name: 'Source Sans 3', family: 'Source Sans 3' },
      contentWidth: '5xl',
      sidebar: 'fully-collapsible',
      topNavigation: false,
      topbar: null,
      explicitSettings: ['appName', 'lightLogo', 'brandTypography', 'logoHeight', 'contentWidth', 'sidebar', 'topNavigation'],
    }
    theme.icons = { pack: 'solid', overrides: { products: 'heroicon-o-cube' } }
    const output: string = exportPanelProviderSnippetPhp(theme)
    expect(output).toContain('recommended for existing applications')
    expect(output).toContain('Keep unrelated provider configuration')
    expect(output).toContain('use Filament\\Support\\Enums\\Width;')
    expect(output).toContain("->brandName('O\\'Reilly \\\\ Admin')")
    expect(output).toContain(`->brandLogo(asset('images/branding/${lightLogo}'))`)
    expect(output).toContain("->brandLogoHeight('3rem')")
    expect(output).toContain('->maxContentWidth(Width::FiveExtraLarge)')
    expect(output).toContain('->sidebarCollapsibleOnDesktop(false)')
    expect(output).toContain('->sidebarFullyCollapsibleOnDesktop(true)')
    expect(output).toContain('->topNavigation(false)')
    expect(output).toContain('->icons([')
    expect(output).toContain("'panels::resources.products.navigation-item' => 'heroicon-o-cube'")
    expect(output).toContain("'panels::resources.orders.navigation-item' => 'heroicon-s-shopping-cart'")
    expect(output).toContain('https://fonts.googleapis.com/css2?family=Source+Sans+3')
    expect(output).toContain('load the selected font through your application')
    expect(output).not.toContain('->topbar(')
    expect(output).not.toContain('->darkModeBrandLogo(')
    expect(output).not.toContain('->favicon(')
    expect(output).not.toContain('class AdminPanelProvider')
    expect(output).not.toContain('PanelBrandingSettings')
    expect(output).not.toContain('ftb_branding')
    expect(output).not.toContain('AuthenticatePreviewPanel')
    expect(output).not.toContain('preview-bridge')
    expect(output).not.toContain('storage_path')
    expect(output).not.toContain('temporary-uploads')
  })

  it('omits the Width import when no exported branding call needs the Width enum', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.branding = {
      ...theme.branding,
      appName: 'Acme Admin',
      topbar: false,
      sidebar: 'top-navigation',
      topNavigation: true,
      explicitSettings: ['appName', 'topbar', 'sidebar', 'topNavigation'],
    }
    const output: string = exportPanelProviderSnippetPhp(theme)
    expect(output).toContain("->brandName('Acme Admin')")
    expect(output).toContain('->topbar(false)')
    expect(output).toContain('->topNavigation(true)')
    expect(output).toContain('->sidebarCollapsibleOnDesktop(false)')
    expect(output).toContain('->sidebarFullyCollapsibleOnDesktop(false)')
    expect(output).not.toContain('use Filament\\Support\\Enums\\Width;')
    expect(output).not.toContain('maxContentWidth')
  })

  it('omits icons for the default icon pack', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.branding = { ...theme.branding, appName: 'Acme Admin', explicitSettings: ['appName'] }
    expect(exportPanelProviderSnippetPhp(theme)).not.toContain('->icons(')
  })
})
