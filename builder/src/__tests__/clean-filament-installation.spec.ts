import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { exportPanelProviderSnippetPhp } from '@/utils/panel-provider-snippet'
import { exportPanelProviderCompleteExamplePhp } from '@/utils/panel-provider-example'
import { exportThemeInstallationGuidance } from '@/utils/theme-installation-guidance'
import { exportThemeCss } from '@/utils/theme-css-export'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeExportOptions } from '@/models/theme-export-options.model'

const options: ThemeExportOptions = { syntax: 'vanilla', strategy: 'minimal' }

describe('clean reference Filament installation', (): void => {
  it('follows the exported snippet and theme registration in an existing clean provider', (): void => {
    const theme: ThemeStateCurrent = createConfiguredTheme('Clean Consumer')
    const snippet: string = exportPanelProviderSnippetPhp(theme)
    const guidance: string = exportThemeInstallationGuidance(theme, options)
    expect(guidance).toContain('public/images/branding/')
    expect(guidance).toContain('explicit booleans')
    const css: string = exportedCss(theme)
    const fixture: string = readFileSync(join(process.cwd(), 'src/__tests__/fixtures/clean-filament-installation-runner.php'), 'utf8')
    const header: string = snippet.split('\n').filter((line: string): boolean => line.startsWith('use ')).join('\n')
    const firstCall: number = snippet.split('\n').findIndex((line: string): boolean => line.startsWith('->'))
    const calls: string = snippet.split('\n').slice(firstCall).join('\n').trim()
    const source: string = fixture
      .replace('/* GENERATED_EXPORT_HEADER */', header)
      .replace('__VENDOR_AUTOLOAD__', join(process.cwd(), '../demo/vendor/autoload.php'))
      .replace('/* GENERATED_EXPORT_CALLS */', calls)
      .replace('/* THEME_REGISTRATION */', "->theme(asset('css/filament/clean/theme.css'))")
    const output: string = runPhp(source, { FTB_CLEAN_THEME_CSS: css, FTB_CLEAN_EXPECT_BRAND_NAME: 'Clean Consumer' })
    expect(output).toContain('/css/filament/clean/theme.css')
    expect(summary(output)).toMatchObject({
      brandName: 'Clean Consumer',
      topNavigation: false,
      topbar: false,
      maxContentWidth: '5xl',
      sidebarCollapsible: false,
      sidebarFullyCollapsible: true,
      icons: { 'panels::resources.products.navigation-item': 'heroicon-o-cube' },
    })
  })

  it('preserves a host top-navigation setting when the draft inherits it', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.branding = { ...theme.branding, appName: 'Inherited Consumer', explicitSettings: ['appName'] }
    const snippet: string = exportPanelProviderSnippetPhp(theme)
    const css: string = exportedCss(theme)
    const fixture: string = readFileSync(join(process.cwd(), 'src/__tests__/fixtures/clean-filament-installation-runner.php'), 'utf8')
    const firstCall: number = snippet.split('\n').findIndex((line: string): boolean => line.startsWith('->'))
    const calls: string = snippet.split('\n').slice(firstCall).join('\n').trim()
    const source: string = fixture
      .replace('/* GENERATED_EXPORT_HEADER */', '')
      .replace('__VENDOR_AUTOLOAD__', join(process.cwd(), '../demo/vendor/autoload.php'))
      .replace('/* GENERATED_EXPORT_CALLS */', calls)
      .replace('/* THEME_REGISTRATION */', "->theme(asset('css/filament/clean/theme.css'))")
    const output: string = runPhp(source, { FTB_CLEAN_THEME_CSS: css, FTB_CLEAN_EXPECT_BRAND_NAME: 'Inherited Consumer' })
    expect(summary(output)).toMatchObject({ brandName: 'Inherited Consumer', topNavigation: true, icons: {} })
  })

  it('boots the exported complete example provider with a compiled Vite theme manifest', (): void => {
    const theme: ThemeStateCurrent = createConfiguredTheme('Complete Consumer')
    const provider: string = exportPanelProviderCompleteExamplePhp(theme)
    const css: string = exportedCss(theme)
    const fixture: string = readFileSync(join(process.cwd(), 'src/__tests__/fixtures/clean-filament-complete-provider-runner.php'), 'utf8')
      .replace('__VENDOR_AUTOLOAD__', join(process.cwd(), '../demo/vendor/autoload.php'))
    const output: string = runPhp(fixture, { FTB_COMPLETE_PROVIDER: provider, FTB_COMPLETE_THEME_CSS: css, FTB_COMPLETE_EXPECT_BRAND_NAME: 'Complete Consumer' })
    expect(output).toContain('/build/assets/theme-admin.css')
    expect(summary(output)).toMatchObject({
      brandName: 'Complete Consumer',
      topNavigation: false,
      topbar: false,
      maxContentWidth: '5xl',
      sidebarCollapsible: false,
      sidebarFullyCollapsible: true,
      icons: { 'panels::resources.products.navigation-item': 'heroicon-o-cube' },
    })
  })
})

function createConfiguredTheme(appName: string): ThemeStateCurrent {
  const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
  const lightLogo: string = `${'a'.repeat(64)}/${'b'.repeat(40)}.png`
  theme.branding = {
    ...theme.branding,
    appName,
    lightLogo,
    logoHeight: '3rem',
    contentWidth: '5xl',
    sidebar: 'fully-collapsible',
    topNavigation: false,
    topbar: false,
    explicitSettings: ['appName', 'lightLogo', 'logoHeight', 'contentWidth', 'sidebar', 'topNavigation', 'topbar'],
  }
  theme.icons = { pack: 'solid', overrides: { products: 'heroicon-o-cube' } }
  return theme
}

function exportedCss(theme: ThemeStateCurrent): string {
  const result: ReturnType<typeof exportThemeCss> = exportThemeCss(theme, options)
  expect(result.errors).toEqual([])
  expect(result.css).toContain('Generated with Filament Theme Builder')
  return result.css
}

function runPhp(source: string, additionalEnvironment: Record<string, string>): string {
  const directory: string = mkdtempSync(join(tmpdir(), 'ftb-clean-installation-'))
  const filename: string = join(directory, 'runner.php')
  try {
    writeFileSync(filename, source)
    return execFileSync('php', [filename], { cwd: directory, encoding: 'utf8', env: { ...process.env, ...additionalEnvironment } })
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

function summary(output: string): Record<string, unknown> {
  const lines: string[] = output.trim().split('\n')
  const line: string | undefined = lines[lines.length - 1]
  if (!line) throw new Error('Clean reference fixture returned no summary')
  return JSON.parse(line) as Record<string, unknown>
}
