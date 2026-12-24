import type { ChartThemeState } from '@/models/chart-theme.model'
import { normalizeChartExportCharts } from '@/utils/chart-export-normalization'

export function exportChartInstallationGuidance(charts: Readonly<ChartThemeState>): string {
  const normalized: ChartThemeState = normalizeChartExportCharts(charts)
  const keys: string[] = Object.keys(normalized)
  const configured: string = keys.length === 0
    ? 'No chart types or series palettes are configured yet; the config file is optional and unconfigured charts remain unchanged.'
    : `Configured charts in this export: ${keys.join(', ')}.`
  return [
    'Filament Theme Builder — chart installation guidance',
    '',
    '1. Optional chart config',
    '   - Copy the generated PHP config to config/filament-theme-builder.php (Laravel config key: filament-theme-builder).',
    '   - The config file is optional; without it, charts keep native Filament colors and types.',
    `   - ${configured}`,
    '   - Series are keyed by zero-based dataset index. label is an optional guard, not the primary key.',
    '   - Renaming a chart key in PHP must match the key passed to the trait. A configured label that does not match the dataset label is skipped and reported.',
    '',
    '2. Trait usage',
    '   - Save InteractsWithFilamentThemeCharts.php to app/Filament/Concerns/InteractsWithFilamentThemeCharts.php and import App\\Filament\\Concerns\\InteractsWithFilamentThemeCharts.',
    '   - Use the trait in each chart widget and keep unrelated widget logic:',
    '     protected function getType(): string',
    '     {',
    "         return $this->themeChartType('revenue-orders', 'line');",
    '     }',
    '     protected function getData(): array',
    '     {',
    '         return $this->themeChartData([',
    "             'labels' => $labels,",
    "             'datasets' => $datasets,",
    "         ], 'revenue-orders');",
    '     }',
    '   - Unconfigured charts and unconfigured series remain unchanged; unrelated widget data and options are preserved.',
    '   - The trait applies the light palette at render time and reports label, type, index, shape, or stale config mismatches without applying the wrong color.',
    '',
    '3. Optional mode-sync asset',
    '   - Copy filament-theme-chart-mode-sync.js to resources/js/filament-theme-chart-mode-sync.js (include it in your Vite input) or to public/js/filament-theme-chart-mode-sync.js.',
    '   - The generated mode-sync asset must be registered once per panel, for example in a service provider:',
    '     FilamentAsset::register([Js::make(\'filament-theme-chart-mode-sync\', Vite::asset(\'resources/js/filament-theme-chart-mode-sync.js\'))]);',
    '   - Alternatively register it through the panel assets array in the panel provider. Registration is limited to matching generated theme config and the script guards against duplicate listeners and updates.',
    '   - Without the mode-sync script, series colors use the light palette in both modes. This export does not claim live dark series support without the mode-sync script.',
    '',
    '4. CSS and PHP are separate',
    '   - The CSS export handles chart surface, sentinel colors, geometry, legend, and tooltip shape. It never contains dataset colors or chart types.',
    '   - The PHP config and trait handle chart types and per-series palettes. CSS-only properties are not required in PHP.',
    '',
    '5. Limitations and safe fallback',
    '   - Third-party Chart.js plugins and per-scale or per-widget getOptions() callbacks remain the application\'s responsibility; only the validated Filament 5.9 chart types, CSS-addressable appearance, series colors, and chart type are exported.',
    '   - Invalid or stale config (schemaVersion mismatch, unknown type, bad colors or indices, label mismatch) falls back safely and reports the mismatch without applying the wrong color.',
    '   - Without the mode-sync script, dark mode continues to show the light series palette. Never treat the export as live dark series support unless the script is registered.',
    '',
  ].join('\n')
}
