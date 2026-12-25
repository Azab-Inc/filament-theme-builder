import { describe, expect, it } from 'vitest'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { markExplicitPath } from '@/utils/foundation-provenance'
import { exportThemeInstallationGuidance } from '@/utils/theme-installation-guidance'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeExportOptions } from '@/models/theme-export-options.model'

const minimal: ThemeExportOptions = { syntax: 'vanilla', strategy: 'minimal' }

describe('theme installation guidance export', (): void => {
  it('tailors default Minimal Vanilla guidance to theme.css registration and safe PanelProvider handling', (): void => {
    const output: string = exportThemeInstallationGuidance(createDefaultCurrentThemeState(), minimal)
    for (const fragment of [
      'Vanilla CSS',
      'Minimal',
      'theme.css',
      'make:filament-theme',
      'resources/css/filament/',
      '@import',
      '->viteTheme(',
      'npm run build',
      'Never overwrite an existing AdminPanelProvider',
      'Complete AdminPanelProvider example is optional',
      'Unconfigured native styles remain Filament defaults',
    ]) expect(output).toContain(fragment)
    for (const absent of [
      'Tailwind CSS 4',
      'Fully Explicit',
      'config/filament-theme-builder.php',
      'InteractsWithFilamentThemeCharts.php',
      'filament-theme-chart-mode-sync.js',
      '->icons(',
      'does not host font files',
      'Custom CSS',
    ]) expect(output).not.toContain(absent)
  })

  it('adapts guidance to Tailwind and Fully Explicit selections', (): void => {
    const output: string = exportThemeInstallationGuidance(createDefaultCurrentThemeState(), { syntax: 'tailwind', strategy: 'fully-explicit' })
    expect(output).toContain('Tailwind CSS 4')
    expect(output).toContain('must be compiled')
    expect(output).toContain('Fully Explicit')
    expect(output).toContain('resolved inheritance')
    expect(output).not.toContain('Minimal exports only explicit overrides')
  })

  it('mentions custom CSS only when the draft contains it', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.customCss = '.fi-btn { color: #123456; }'
    const output: string = exportThemeInstallationGuidance(theme, minimal)
    expect(output).toContain('Custom CSS')
    expect(output).toContain('after the generated CSS')
  })

  it('explains curated and custom foundation fonts must be loaded by the application', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.foundations.typography = {
      body: { kind: 'curated', name: 'Inter', family: 'Inter', provider: 'google-fonts' },
      heading: { kind: 'custom', name: 'Editorial Sans', family: 'Editorial Sans' },
      mono: { kind: 'system', name: 'System Mono', family: 'ui-monospace' },
    }
    markExplicitPath(theme.foundations, 'typography.body')
    markExplicitPath(theme.foundations, 'typography.heading')
    const output: string = exportThemeInstallationGuidance(theme, minimal)
    expect(output).toContain('Inter')
    expect(output).toContain('Editorial Sans')
    expect(output).toContain('does not host font files')
    expect(output).toContain('must be loaded by your application')
    expect(output).not.toContain('fonts.googleapis.com/css2?family=Editorial+Sans')
  })

  it('adapts to explicit branding, assets, booleans, and brand typography without implying CSS hides the topbar', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.branding = {
      ...theme.branding,
      appName: 'Acme Admin',
      lightLogo: `${'a'.repeat(64)}/${'b'.repeat(40)}.png`,
      brandTypography: { kind: 'custom', name: 'Brand Sans', family: 'Brand Sans' },
      topNavigation: false,
      topbar: false,
      explicitSettings: ['appName', 'lightLogo', 'brandTypography', 'topNavigation', 'topbar'],
    }
    const output: string = exportThemeInstallationGuidance(theme, minimal)
    expect(output).toContain('public/images/branding/')
    expect(output).toContain('explicit booleans')
    expect(output).toContain('omitted')
    expect(output).toContain('Brand Sans')
    expect(output).toContain('must be loaded by your application')
    expect(output).toContain('CSS alone does not hide the Filament topbar')
    expect(output).toContain('->topNavigation(false)')
    expect(output).toContain('->topbar(false)')
  })

  it('includes icon guidance only for non-default icon configuration and notes resource key adaptation', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    const output: string = exportThemeInstallationGuidance(theme, minimal)
    expect(output).not.toContain('->icons(')
    expect(output).not.toContain('Heroicons')
    theme.icons = { pack: 'solid', overrides: { products: 'heroicon-o-cube' } }
    const icons: string = exportThemeInstallationGuidance(theme, minimal)
    expect(icons).toContain('->icons(')
    expect(icons).toContain('Heroicons')
    expect(icons).toContain('match your own resources')
  })

  it('includes chart handoff steps and configured chart keys only when charts are configured', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.charts = {
      'revenue-orders': { type: 'line' },
      'stock-levels': { series: { '0': { light: { background: '#112233' } } } },
    }
    const output: string = exportThemeInstallationGuidance(theme, minimal)
    for (const fragment of [
      'config/filament-theme-builder.php',
      'app/Filament/Concerns/InteractsWithFilamentThemeCharts.php',
      'filament-theme-chart-mode-sync.js',
      'revenue-orders',
      'stock-levels',
      'Without the mode-sync script, series colors use the light palette in both modes.',
      'CSS alone does not contain chart types or dataset colors',
    ]) expect(output).toContain(fragment)
  })
})
