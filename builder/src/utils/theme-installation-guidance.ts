import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeExportOptions } from '@/models/theme-export-options.model'
import type { ThemeExportHandoffFeatures } from '@/models/theme-export-handoff-features.model'
import { CHART_CONFIG_FILENAME, CHART_MODE_SYNC_FILENAME, CHART_TRAIT_FILENAME } from '@/utils/chart-export-constants'
import { detectThemeExportHandoffFeatures } from '@/utils/theme-export-handoff-features'

export function exportThemeInstallationGuidance(theme: Readonly<ThemeStateCurrent>, options: ThemeExportOptions): string {
  const features: ThemeExportHandoffFeatures = detectThemeExportHandoffFeatures(theme)
  const cssLabel: string = options.syntax === 'tailwind' ? 'Tailwind @apply' : 'Vanilla CSS'
  const strategyLabel: string = options.strategy === 'fully-explicit' ? 'Fully Explicit' : 'Minimal'
  const sections: Array<{ title: string; lines: string[] }> = []
  sections.push({
    title: 'Add the theme stylesheet',
    lines: stylesheetLines(options),
  })
  if (features.customCss) {
    sections.push({
      title: 'Custom CSS',
      lines: ['   - Your exported stylesheet includes the Custom CSS section after the generated CSS; review its selectors and scope before production use.'],
    })
  }
  if (features.curatedFonts.length > 0 || features.customFonts.length > 0) {
    sections.push({
      title: 'Load fonts',
      lines: fontLines(features),
    })
  }
  sections.push({
    title: 'PanelProvider and provider changes',
    lines: providerLines(theme, features),
  })
  if (features.charts) {
    sections.push({
      title: 'Chart configuration (optional handoffs)',
      lines: chartLines(Object.keys(theme.charts).sort()),
    })
  }
  sections.push({
    title: 'Verify',
    lines: [
      '   - Run your normal asset build, then verify the panel in both light and dark mode.',
      '   - The builder export never modifies your application files or provider configuration.',
    ],
  })
  const body: string[] = sections.flatMap((section: { title: string; lines: string[] }, index: number): string[] => [`${index + 1}. ${section.title}`, ...section.lines, ''])
  return [
    'Filament Theme Builder — installation guidance',
    '',
    'Generated from the current builder draft. Follow the steps that apply to the features configured in this draft.',
    '',
    `Selected CSS export: ${cssLabel} · ${strategyLabel}`,
    '',
    ...body,
  ].join('\n')
}

function stylesheetLines(options: ThemeExportOptions): string[] {
  const lines: string[] = []
  if (options.syntax === 'tailwind') {
    lines.push(
      '   - The exported Tailwind @apply source must be compiled with Tailwind CSS 4 after importing the installed Filament theme.',
      '   - Save the exported theme.tailwind.css into your Laravel project and include it in your Tailwind/Vite input after the Filament theme import.',
    )
  } else {
    lines.push(
      '   - Download theme.css (Vanilla CSS) and place it in your Laravel project, for example resources/css/filament/<panel-id>/theme-builder.css.',
      '   - Import the exported CSS after the installed Filament theme import in your Filament custom theme CSS file, for example:',
      "     @import '../../../../vendor/filament/filament/resources/css/theme.css';",
      "     @import './theme-builder.css';",
    )
  }
  lines.push(
    '   - With Filament 5.9, create a custom theme with `php artisan make:filament-theme` (alias `filament:theme`); it creates resources/css/filament/<panel-id>/theme.css, adds the Vite input, and prints the registration steps for your panel.',
    "   - Register the theme in your panel provider with ->viteTheme('resources/css/filament/<panel-id>/theme.css'); when not using Vite, compile the theme and register it with ->theme(asset('css/filament/<panel-id>/theme.css')).",
    '   - Run your normal asset build after adding the file to your Vite input: npm run build.',
  )
  lines.push(options.strategy === 'fully-explicit'
    ? '   - Fully Explicit exports resolved inheritance for selected controls. Unconfigured native styles remain Filament defaults.'
    : '   - Minimal exports only explicit overrides. Unconfigured native styles remain Filament defaults.')
  return lines
}

function fontLines(features: ThemeExportHandoffFeatures): string[] {
  const lines: string[] = [
    '   - Filament Theme Builder does not host font files. Every non-system font used by this theme must be loaded by your application before the panel renders (for example with @font-face files in your Vite/CSS build or a Google Fonts stylesheet).',
  ]
  for (const name of features.curatedFonts) lines.push(`   - Curated Google Font: ${name}. Load it through your application, for example with a Google Fonts stylesheet or self-hosted font files.`)
  for (const name of features.customFonts) lines.push(`   - Custom font family: ${name}. Load this font family through your application; the builder does not host or bundle it.`)
  return lines
}

function providerLines(theme: Readonly<ThemeStateCurrent>, features: ThemeExportHandoffFeatures): string[] {
  const lines: string[] = [
    '   - Never overwrite an existing AdminPanelProvider or unrelated provider configuration.',
    '   - Use snippet mode by default for existing projects: paste only the relevant imports and method calls into your existing panel(Panel $panel): Panel method. Omitted options remain inherited from the host panel.',
    '   - The Complete AdminPanelProvider example is optional and is a standalone starting point only; it is not a replacement for your existing provider.',
  ]
  if (features.branding) {
    lines.push('   - Copy uploaded branding assets into public/images/branding/ using the paths referenced by the PanelProvider snippet.')
    const booleans: string[] = []
    if (theme.branding.explicitSettings.includes('topNavigation') && theme.branding.topNavigation !== null) booleans.push(`->topNavigation(${theme.branding.topNavigation ? 'true' : 'false'})`)
    if (theme.branding.explicitSettings.includes('topbar') && theme.branding.topbar !== null) booleans.push(`->topbar(${theme.branding.topbar ? 'true' : 'false'})`)
    const details: string = booleans.length > 0 ? ` (${booleans.join(', ')})` : ''
    lines.push(`   - Use explicit booleans${details} intentionally; omitted or inherited settings preserve host defaults.`)
    lines.push('   - CSS alone does not hide the Filament topbar or change other runtime navigation options; use the exported PanelProvider method calls.')
  }
  if (features.icons) {
    lines.push('   - The exported ->icons([...]) mapping uses Heroicons identifiers and Filament resource navigation keys. Keep only the keys that match your own resources.')
  }
  if (!features.branding && !features.icons) {
    lines.push('   - No PanelProvider method changes are required for this draft; only theme registration applies.')
  }
  return lines
}

function chartLines(keys: readonly string[]): string[] {
  return [
    `   - Copy the generated chart PHP config to config/${CHART_CONFIG_FILENAME} (Laravel config key: filament-theme-builder).`,
    `   - Copy the generated trait to app/Filament/Concerns/${CHART_TRAIT_FILENAME} and use it in the chart widgets you configured.`,
    `   - Move the optional mode-sync script to resources/js/${CHART_MODE_SYNC_FILENAME} (or public/js/${CHART_MODE_SYNC_FILENAME}) and register it once per panel. Without the mode-sync script, series colors use the light palette in both modes.`,
    `   - Configured charts: ${keys.join(', ')}. Series are keyed by zero-based dataset index.`,
    '   - CSS alone does not contain chart types or dataset colors. See the generated chart installation guidance for the full trait and registration steps.',
  ]
}
