import { describe, expect, it } from 'vitest'
import { exportChartInstallationGuidance } from '@/utils/chart-installation-guidance'
import { sampleChartExportState } from './support/chart-export-test-data'

describe('chart installation guidance export', (): void => {
  it('explains config location, trait usage, key/label matching, asset registration, unchanged native charts and limitations', (): void => {
    const output: string = exportChartInstallationGuidance(sampleChartExportState)
    for (const fragment of [
      'config/filament-theme-builder.php',
      'config/filament-theme-builder',
      'alpha-chart',
      'zeta-chart',
      'InteractsWithFilamentThemeCharts',
      'app/Filament/Concerns/InteractsWithFilamentThemeCharts.php',
      'themeChartType(',
      "themeChartData(",
      'zero-based',
      'label',
      'Unconfigured charts and unconfigured series remain unchanged',
      'unrelated widget data and options are preserved',
      'FilamentAsset::register',
      'registered once per panel',
      'Without the mode-sync script, series colors use the light palette in both modes.',
      'does not claim live dark series support without the mode-sync script',
      'CSS export',
      'never contains dataset colors or chart types',
      'CSS-only properties are not required in PHP',
      'Third-party Chart.js plugins',
      'per-scale',
      'stale',
      'reports the mismatch without applying the wrong color',
    ]) expect(output).toContain(fragment)
  })

  it('states that no charts are configured when chart state is empty', (): void => {
    expect(exportChartInstallationGuidance({})).toContain('No chart types or series palettes are configured yet')
  })
})
