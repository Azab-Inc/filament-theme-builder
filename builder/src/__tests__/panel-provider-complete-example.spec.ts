import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { exportPanelProviderCompleteExamplePhp } from '@/utils/panel-provider-example'
import type { ThemeStateCurrent } from '@/models/theme.model'

describe('complete AdminPanelProvider example export', (): void => {
  it('exports a valid, clearly labeled example provider for a default draft', (): void => {
    const output: string = exportPanelProviderCompleteExamplePhp(createDefaultCurrentThemeState())
    expect(output).toContain('<?php')
    expect(output).toContain('namespace App\\Providers\\Filament;')
    expect(output).toContain('class AdminPanelProvider extends PanelProvider')
    expect(output).toContain('public function panel(Panel $panel): Panel')
    expect(output).toContain('->default()')
    expect(output).toContain("->id('admin')")
    expect(output).toContain("->path('admin')")
    expect(output).toContain('->login()')
    expect(output).toContain("->viteTheme('resources/css/filament/admin/theme.css')")
    expect(output).toContain('->pages([')
    expect(output).toContain('->middleware([')
    expect(output).toContain('->authMiddleware([')
    expect(output).toContain('EXAMPLE ONLY')
    expect(output).toContain('Do not overwrite an existing provider')
    expect(output).not.toContain('->brandName(')
    expect(output).not.toContain('->icons(')
    expect(output).not.toContain('use Filament\\Support\\Enums\\Width;')
    expect(output).not.toContain('PanelBrandingSettings')
    expect(output).not.toContain('ftb_branding')
    expect(output).not.toContain('AuthenticatePreviewPanel')
    expect(output).not.toContain('preview-bridge')
    expect(output).not.toContain('storage_path')
    expect(output).not.toContain('temporary-uploads')
    expect(phpLint(output)).toContain('No syntax errors detected')
  })

  it('inserts configured branding and icon calls without replacing inherited settings', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.branding = {
      ...theme.branding,
      appName: 'Clean Consumer',
      logoHeight: '3rem',
      brandTypography: { kind: 'custom', name: 'Brand Sans', family: 'Brand Sans' },
      contentWidth: '5xl',
      sidebar: 'fully-collapsible',
      topNavigation: false,
      topbar: null,
      explicitSettings: ['appName', 'logoHeight', 'brandTypography', 'contentWidth', 'sidebar', 'topNavigation'],
    }
    theme.icons = { pack: 'solid', overrides: { products: 'heroicon-o-cube' } }
    const output: string = exportPanelProviderCompleteExamplePhp(theme)
    expect(output).toContain('use Filament\\Support\\Enums\\Width;')
    expect(output).toContain("->brandName('Clean Consumer')")
    expect(output).toContain("->brandLogoHeight('3rem')")
    expect(output).toContain('->maxContentWidth(Width::FiveExtraLarge)')
    expect(output).toContain('->sidebarCollapsibleOnDesktop(false)')
    expect(output).toContain('->sidebarFullyCollapsibleOnDesktop(true)')
    expect(output).toContain('->topNavigation(false)')
    expect(output).toContain('->icons([')
    expect(output).toContain("'panels::resources.products.navigation-item' => 'heroicon-o-cube'")
    expect(output).toContain('->viteTheme(')
    expect(output).not.toContain('->topbar(')
    expect(output).toContain('load the selected font through your application')
    expect(phpLint(output)).toContain('No syntax errors detected')
  })
})

function phpLint(source: string): string {
  const directory: string = mkdtempSync(join(tmpdir(), 'ftb-provider-example-'))
  const filename: string = join(directory, 'AdminPanelProvider.php')
  try {
    writeFileSync(filename, source)
    return execFileSync('php', ['-l', filename], { encoding: 'utf8' })
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}
