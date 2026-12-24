<?php

namespace {
    $GLOBALS['ftb_test_config_value'] = null;

    function config(string $key): mixed
    {
        return $key === 'filament-theme-builder' ? $GLOBALS['ftb_test_config_value'] : null;
    }

    function asset(string $path): string
    {
        return '/assets/'.ltrim($path, '/');
    }
}

namespace Tests\Fixtures {
    require $argv[1];

    use App\Filament\Concerns\InteractsWithFilamentThemeCharts;

    $configPath = $argv[2];
    $scenario = $argv[3] ?? 'valid';

    final class ConsumerChart
    {
        use InteractsWithFilamentThemeCharts;

        /** @var list<string> */
        public array $reports = [];

        protected function themeChartReport(string $message): void
        {
            $this->reports[] = $message;
        }

        public function type(string $key, string $default): string
        {
            return $this->themeChartType($key, $default);
        }

        /** @param array<string, mixed> $data */
        public function data(array $data, string $key): array
        {
            return $this->themeChartData($data, $key);
        }

        public function assets(): string
        {
            return $this->themeChartAssets();
        }
    }

    /** @param array<string, mixed> $config */
    function configure(?array $config): void
    {
        $GLOBALS['ftb_test_config_value'] = $config;
    }

    /** @return array<string, mixed> */
    function inputData(string $label = 'Revenue (cents)'): array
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

    $generatedConfig = require $configPath;
    $chart = new ConsumerChart;

    if ($scenario === 'config') {
        configure(null);
        echo json_encode([
            'config' => $generatedConfig,
            'assets' => $chart->assets(),
            'defaultType' => $chart->type('missing-chart', 'line'),
            'defaultData' => $chart->data(['labels' => [], 'datasets' => []], 'missing-chart'),
        ], JSON_THROW_ON_ERROR);

        return;
    }

    if ($scenario === 'missing-config') {
        configure(null);
        echo json_encode(['type' => $chart->type('revenue-orders', 'line'), 'data' => $chart->data(inputData(), 'revenue-orders'), 'reports' => $chart->reports], JSON_THROW_ON_ERROR);

        return;
    }

    if ($scenario === 'stale-schema') {
        configure(['schemaVersion' => 2, 'charts' => $generatedConfig['charts']]);
        echo json_encode(['type' => $chart->type('revenue-orders', 'line'), 'data' => $chart->data(inputData(), 'revenue-orders'), 'reports' => $chart->reports], JSON_THROW_ON_ERROR);

        return;
    }

    if ($scenario === 'invalid-type') {
        configure(['schemaVersion' => 1, 'charts' => ['revenue-orders' => ['type' => 'area', 'series' => $generatedConfig['charts']['revenue-orders']['series']]]]);
        echo json_encode(['type' => $chart->type('revenue-orders', 'line'), 'data' => $chart->data(inputData(), 'revenue-orders'), 'reports' => $chart->reports], JSON_THROW_ON_ERROR);

        return;
    }

    if ($scenario === 'invalid-color') {
        configure(['schemaVersion' => 1, 'charts' => ['revenue-orders' => ['type' => 'bar', 'series' => [0 => ['label' => 'Revenue (cents)', 'light' => ['background' => 'red']]]]]]);
        echo json_encode(['type' => $chart->type('revenue-orders', 'line'), 'data' => $chart->data(inputData(), 'revenue-orders'), 'reports' => $chart->reports], JSON_THROW_ON_ERROR);

        return;
    }

    if ($scenario === 'label-mismatch') {
        configure($generatedConfig);
        echo json_encode(['type' => $chart->type('revenue-orders', 'line'), 'data' => $chart->data(inputData('Changed label'), 'revenue-orders'), 'reports' => $chart->reports], JSON_THROW_ON_ERROR);

        return;
    }

    if ($scenario === 'dark-only') {
        configure(['schemaVersion' => 1, 'charts' => ['revenue-orders' => ['type' => 'bar', 'series' => [0 => ['label' => 'Revenue (cents)', 'dark' => ['background' => '#778899']]]]]]);
        echo json_encode(['type' => $chart->type('revenue-orders', 'line'), 'data' => $chart->data(inputData(), 'revenue-orders'), 'reports' => $chart->reports], JSON_THROW_ON_ERROR);

        return;
    }

    if ($scenario === 'idempotent') {
        configure($generatedConfig);
        $first = $chart->data(inputData(), 'revenue-orders');
        $second = $chart->data($first, 'revenue-orders');
        echo json_encode(['first' => $first, 'second' => $second, 'reports' => $chart->reports], JSON_THROW_ON_ERROR);

        return;
    }

    if ($scenario === 'invalid-series-index') {
        configure(['schemaVersion' => 1, 'charts' => ['revenue-orders' => ['type' => 'bar', 'series' => [99 => ['light' => ['background' => '#112233']]]]]]);
        echo json_encode(['type' => $chart->type('revenue-orders', 'line'), 'data' => $chart->data(inputData(), 'revenue-orders'), 'reports' => $chart->reports], JSON_THROW_ON_ERROR);

        return;
    }

    if ($scenario === 'invalid-series-key') {
        configure(['schemaVersion' => 1, 'charts' => ['revenue-orders' => ['type' => 'bar', 'series' => ['foo' => ['light' => ['background' => '#112233']]]]]]);
        echo json_encode(['type' => $chart->type('revenue-orders', 'line'), 'data' => $chart->data(inputData(), 'revenue-orders'), 'reports' => $chart->reports], JSON_THROW_ON_ERROR);

        return;
    }

    if ($scenario === 'invalid-key') {
        configure($generatedConfig);
        echo json_encode(['type' => $chart->type('Bad Key', 'line'), 'data' => $chart->data(inputData(), 'Bad Key'), 'reports' => $chart->reports], JSON_THROW_ON_ERROR);

        return;
    }

    configure($generatedConfig);
    echo json_encode([
        'type' => $chart->type('revenue-orders', 'line'),
        'defaultType' => $chart->type('missing-chart', 'line'),
        'data' => $chart->data(inputData(), 'revenue-orders'),
        'reports' => $chart->reports,
    ], JSON_THROW_ON_ERROR);
}
