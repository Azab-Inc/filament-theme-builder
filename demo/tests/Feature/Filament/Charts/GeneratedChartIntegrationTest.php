<?php

namespace Tests\Feature\Filament\Charts;

use Filament\Support\Assets\Js;
use Filament\Support\Facades\FilamentAsset;
use Tests\Fixtures\Charts\ConsumerChart;
use Tests\TestCase;

require_once dirname(__DIR__, 3).'/Fixtures/Charts/InteractsWithFilamentThemeCharts.php';

class GeneratedChartIntegrationTest extends TestCase
{
    /** @return array<string, mixed> */
    private function generatedConfig(): array
    {
        $config = require dirname(__DIR__, 3).'/Fixtures/Charts/filament-theme-builder.php';

        return is_array($config) ? $config : [];
    }

    /** @param  array<string, mixed>|null  $config */
    private function useConfig(?array $config): void
    {
        config(['filament-theme-builder' => $config]);
    }

    /** @return array<string, mixed> */
    private function inputData(string $label = 'Revenue (cents)'): array
    {
        return [
            'labels' => ['Mon', 'Tue'],
            'datasets' => [
                ['label' => $label, 'data' => [1, 2], 'borderColor' => '#000000', 'custom' => 'keep'],
                ['label' => 'Orders', 'data' => [3, 4], 'hoverBackgroundColor' => '#000000'],
                ['label' => 'Unconfigured', 'data' => [5, 6], 'backgroundColor' => '#abcdef'],
            ],
        ];
    }

    /** @param  list<string>  $reports */
    private function assertReported(array $reports, string $fragment): void
    {
        $this->assertNotEmpty(array_filter($reports, fn (string $report): bool => str_contains($report, $fragment)), 'Expected report containing: '.$fragment);
    }

    public function test_generated_config_is_valid_versioned_php_with_zero_based_series_and_light_dark_colors(): void
    {
        $config = $this->generatedConfig();
        $chart = $config['charts']['revenue-orders'] ?? null;

        $this->assertSame(1, $config['schemaVersion'] ?? null);
        $this->assertIsArray($chart);
        $this->assertSame('bar', $chart['type'] ?? null);
        $this->assertIsArray($chart['series'] ?? null);
        $this->assertSame([0, 1], array_keys($chart['series']));
        $this->assertSame('Revenue (cents)', $chart['series'][0]['label'] ?? null);
        $this->assertSame('#112233', $chart['series'][0]['light']['background'] ?? null);
        $this->assertSame('#aabbcc', $chart['series'][0]['dark']['border'] ?? null);
        $this->assertSame('#445566', $chart['series'][1]['light']['background'] ?? null);
        $this->assertSame('#556677', $chart['series'][1]['light']['hoverBackground'] ?? null);
    }

    public function test_trait_applies_type_and_light_palette_by_key_index_and_label_and_preserves_unrelated_logic(): void
    {
        $chart = new ConsumerChart;
        $this->useConfig($this->generatedConfig());

        $this->assertSame('bar', $chart->type('revenue-orders', 'line'));
        $this->assertSame('line', $chart->type('unconfigured-chart', 'line'));

        $data = $chart->data($this->inputData(), 'revenue-orders');
        $datasets = $data['datasets'];

        $this->assertSame('Revenue (cents)', $datasets[0]['label']);
        $this->assertSame([1, 2], $datasets[0]['data']);
        $this->assertSame('keep', $datasets[0]['custom']);
        $this->assertSame('#112233', $datasets[0]['backgroundColor']);
        $this->assertSame('#223344', $datasets[0]['borderColor']);
        $this->assertSame('revenue-orders', $datasets[0]['ftbThemeChart']);
        $this->assertSame(0, $datasets[0]['ftbThemeSeries']);
        $this->assertSame('#445566', $datasets[1]['backgroundColor']);
        $this->assertSame('#556677', $datasets[1]['hoverBackgroundColor']);
        $this->assertSame(1, $datasets[1]['ftbThemeSeries']);
        $this->assertSame(['label' => 'Unconfigured', 'data' => [5, 6], 'backgroundColor' => '#abcdef'], $datasets[2]);
        $this->assertSame([], $chart->reports);
    }

    public function test_label_mismatch_skips_series_and_reports_without_applying_wrong_color(): void
    {
        $chart = new ConsumerChart;
        $this->useConfig($this->generatedConfig());

        $data = $chart->data($this->inputData('Changed label'), 'revenue-orders');

        $this->assertSame(['label' => 'Changed label', 'data' => [1, 2], 'borderColor' => '#000000', 'custom' => 'keep'], $data['datasets'][0]);
        $this->assertArrayNotHasKey('ftbThemeChart', $data['datasets'][0]);
        $this->assertSame('#445566', $data['datasets'][1]['backgroundColor']);
        $this->assertReported($chart->reports, 'label mismatch');
    }

    public function test_invalid_type_stale_schema_and_invalid_colors_fall_back_safely_and_report(): void
    {
        $chart = new ConsumerChart;
        $series = $this->generatedConfig()['charts']['revenue-orders']['series'];

        $this->useConfig(['schemaVersion' => 1, 'charts' => ['revenue-orders' => ['type' => 'area', 'series' => $series]]]);
        $this->assertSame('line', $chart->type('revenue-orders', 'line'));
        $this->assertArrayNotHasKey('ftbThemeChart', $chart->data($this->inputData(), 'revenue-orders')['datasets'][0]);
        $this->assertReported($chart->reports, 'Invalid chart type');

        $chart = new ConsumerChart;
        $this->useConfig(['schemaVersion' => 2, 'charts' => $this->generatedConfig()['charts']]);
        $this->assertSame('line', $chart->type('revenue-orders', 'line'));
        $this->assertArrayNotHasKey('ftbThemeChart', $chart->data($this->inputData(), 'revenue-orders')['datasets'][0]);
        $this->assertReported($chart->reports, 'stale schemaVersion');

        $chart = new ConsumerChart;
        $this->useConfig(['schemaVersion' => 1, 'charts' => ['revenue-orders' => ['type' => 'bar', 'series' => [0 => ['label' => 'Revenue (cents)', 'light' => ['background' => 'red']]]]]]);
        $data = $chart->data($this->inputData(), 'revenue-orders');
        $this->assertArrayNotHasKey('backgroundColor', $data['datasets'][0]);
        $this->assertReported($chart->reports, 'Invalid series palette');

        $chart = new ConsumerChart;
        $this->useConfig($this->generatedConfig());
        $this->assertSame('line', $chart->type('Bad Key', 'line'));
        $this->assertReported($chart->reports, 'Invalid chart key');

        foreach ([99, 'foo'] as $invalidIndex) {
            $chart = new ConsumerChart;
            $this->useConfig(['schemaVersion' => 1, 'charts' => ['revenue-orders' => ['type' => 'bar', 'series' => [$invalidIndex => ['light' => ['background' => '#112233']]]]]]);
            $this->assertSame('line', $chart->type('revenue-orders', 'line'));
            $this->assertArrayNotHasKey('ftbThemeChart', $chart->data($this->inputData(), 'revenue-orders')['datasets'][0]);
            $this->assertReported($chart->reports, 'Invalid series index');
        }

        $chart = new ConsumerChart;
        $this->useConfig(null);
        $this->assertSame('line', $chart->type('revenue-orders', 'line'));
        $this->assertSame($this->inputData(), $chart->data($this->inputData(), 'revenue-orders'));
        $this->assertSame([], $chart->reports);
    }

    public function test_dark_only_palette_marks_dataset_and_data_application_is_idempotent(): void
    {
        $chart = new ConsumerChart;
        $this->useConfig(['schemaVersion' => 1, 'charts' => ['revenue-orders' => ['type' => 'bar', 'series' => [0 => ['label' => 'Revenue (cents)', 'dark' => ['background' => '#778899']]]]]]);

        $darkOnly = $chart->data($this->inputData(), 'revenue-orders');
        $this->assertArrayNotHasKey('backgroundColor', $darkOnly['datasets'][0]);
        $this->assertSame('#000000', $darkOnly['datasets'][0]['borderColor']);
        $this->assertSame('revenue-orders', $darkOnly['datasets'][0]['ftbThemeChart']);
        $this->assertSame(0, $darkOnly['datasets'][0]['ftbThemeSeries']);
        $this->assertSame([], $chart->reports);

        $this->useConfig($this->generatedConfig());
        $first = $chart->data($this->inputData(), 'revenue-orders');
        $second = $chart->data($first, 'revenue-orders');
        $this->assertSame($first, $second);
        $this->assertSame([], $chart->reports);
    }

    public function test_mode_sync_asset_guard_is_dependency_free_and_trait_asset_path_is_stable(): void
    {
        $script = file_get_contents(dirname(__DIR__, 3).'/Fixtures/Charts/filament-theme-chart-mode-sync.js');
        $this->assertIsString($script);
        $this->assertStringContainsString("'__filamentThemeBuilderChartModeSync'", $script);
        $this->assertStringContainsString('existing.installed', $script);
        $this->assertStringContainsString('MutationObserver', $script);
        $this->assertStringNotContainsString('import ', $script);
        $this->assertStringNotContainsString('https://', $script);

        $chart = new ConsumerChart;
        $first = $chart->assets();
        $this->assertStringEndsWith('/js/filament-theme-chart-mode-sync.js', $first);
        $this->assertSame($first, $chart->assets());

        $asset = Js::make('filament-theme-chart-mode-sync', '/js/filament-theme-chart-mode-sync.js');
        $this->assertSame('filament-theme-chart-mode-sync', $asset->getId());
        $this->assertFalse($asset->isRemote());
        $this->assertTrue(method_exists(FilamentAsset::class, 'register'));
    }
}
