import { describe, expect, it } from 'vitest'
import { exportChartTraitPhp } from '@/utils/chart-trait-export'

describe('chart trait export', (): void => {
  it('emits the documented trait with bounded validation, reporting and marker metadata', (): void => {
    const output: string = exportChartTraitPhp()
    for (const fragment of [
      'namespace App\\Filament\\Concerns;',
      'trait InteractsWithFilamentThemeCharts',
      'protected function themeChartType(string $key, string $default): string',
      'protected function themeChartData(array $data, string $key): array',
      'protected function themeChartAssets(): string',
      "config('filament-theme-builder')",
      "'schemaVersion'] ?? null) !== 1",
      "private const THEME_CHART_FIELDS = [",
      "'background' => 'backgroundColor'",
      "'border' => 'borderColor'",
      "'pointBackground' => 'pointBackgroundColor'",
      "'pointBorder' => 'pointBorderColor'",
      "'hoverBackground' => 'hoverBackgroundColor'",
      "'hoverBorder' => 'hoverBorderColor'",
      "private const THEME_CHART_TYPES = [",
      "'ftbThemeChart'",
      "'ftbThemeSeries'",
      'themeChartReport',
      'Chart series label mismatch',
      'Invalid chart type',
      'stale schemaVersion',
      'Without the generated mode-sync script, series colors use the light palette in both modes.',
    ]) expect(output).toContain(fragment)
  })

  it('keeps CSS-only chart properties out of the generated PHP trait', (): void => {
    const output: string = exportChartTraitPhp()
    expect(output).not.toMatch(/--chart-|--stat-chart-|\.fi-wi-|fi-wi-chart-|line-tension|point-radius|bar-border-radius|tooltip-border-width/)
  })
})
