<?php

namespace App\Filament\Support;

final class ChartFixtureCatalog
{
    public const CONTRACT = 'ftb-demo-chart-fixtures@1';

    /** @var list<string> */
    public const KEYS = [
        'fixture-line',
        'fixture-bar',
        'fixture-pie',
        'fixture-doughnut',
        'fixture-polar-area',
        'fixture-radar',
        'fixture-scatter',
        'fixture-bubble',
    ];

    /** @var list<string> */
    private const LABELS = ['Mon', 'Tue', 'Wed', 'Thu'];

    /** @var array<string, array{label: string, type: string, datasets: list<array{label: string, data: list<int|array{x: float|int, y: float|int, r?: float|int}>}>}> */
    private const DEFINITIONS = [
        'fixture-line' => [
            'label' => 'Line fixture',
            'type' => 'line',
            'datasets' => [
                ['label' => 'Line value', 'data' => [4, 7, 5, 9]],
            ],
        ],
        'fixture-bar' => [
            'label' => 'Bar fixture',
            'type' => 'bar',
            'datasets' => [
                ['label' => 'Bar plans', 'data' => [3, 6, 4, 8]],
                ['label' => 'Bar actuals', 'data' => [2, 5, 6, 7]],
            ],
        ],
        'fixture-pie' => [
            'label' => 'Pie fixture',
            'type' => 'pie',
            'datasets' => [
                ['label' => 'Pie share', 'data' => [5, 3, 4, 2]],
            ],
        ],
        'fixture-doughnut' => [
            'label' => 'Doughnut fixture',
            'type' => 'doughnut',
            'datasets' => [
                ['label' => 'Doughnut share', 'data' => [4, 6, 2, 5]],
            ],
        ],
        'fixture-polar-area' => [
            'label' => 'Polar area fixture',
            'type' => 'polarArea',
            'datasets' => [
                ['label' => 'Polar share', 'data' => [6, 2, 5, 3]],
            ],
        ],
        'fixture-radar' => [
            'label' => 'Radar fixture',
            'type' => 'radar',
            'datasets' => [
                ['label' => 'Radar baseline', 'data' => [5, 4, 3, 6]],
                ['label' => 'Radar measured', 'data' => [4, 6, 5, 3]],
            ],
        ],
        'fixture-scatter' => [
            'label' => 'Scatter fixture',
            'type' => 'scatter',
            'datasets' => [
                ['label' => 'Scatter points', 'data' => [
                    ['x' => 1, 'y' => 2],
                    ['x' => 2, 'y' => 4],
                    ['x' => 3, 'y' => 3],
                    ['x' => 4, 'y' => 6],
                ]],
            ],
        ],
        'fixture-bubble' => [
            'label' => 'Bubble fixture',
            'type' => 'bubble',
            'datasets' => [
                ['label' => 'Bubble cohort A', 'data' => [
                    ['x' => 1, 'y' => 2, 'r' => 5],
                    ['x' => 2, 'y' => 4, 'r' => 7],
                    ['x' => 3, 'y' => 3, 'r' => 4],
                    ['x' => 4, 'y' => 6, 'r' => 6],
                ]],
                ['label' => 'Bubble cohort B', 'data' => [
                    ['x' => 1.5, 'y' => 3, 'r' => 6],
                    ['x' => 2.5, 'y' => 5, 'r' => 8],
                    ['x' => 3.5, 'y' => 4, 'r' => 5],
                    ['x' => 4.5, 'y' => 7, 'r' => 7],
                ]],
            ],
        ],
    ];

    /**
     * @return array{label: string, type: string, labels: list<string>, datasets: list<array{label: string, data: list<int|array{x: float|int, y: float|int, r?: float|int}>}>}|null
     */
    public static function definition(string $key): ?array
    {
        $definition = self::DEFINITIONS[$key] ?? null;

        if ($definition === null) {
            return null;
        }

        return [
            'label' => $definition['label'],
            'type' => $definition['type'],
            'labels' => self::LABELS,
            'datasets' => $definition['datasets'],
        ];
    }

    /**
     * @return array{labels: list<string>, datasets: list<array{label: string, data: list<int|array{x: float|int, y: float|int, r?: float|int}>}>}
     */
    public static function fixtureData(string $key, string $state = ChartFixtureState::DEFAULT, ?string $filter = null): array
    {
        $definition = self::definition($key);

        if ($definition === null) {
            return ['labels' => [], 'datasets' => []];
        }

        if ($state === ChartFixtureState::EMPTY) {
            return ['labels' => [], 'datasets' => []];
        }

        $labels = $definition['labels'];
        $datasets = $definition['datasets'];

        if ($state === ChartFixtureState::FILTERED && in_array($filter, ['first', 'second'], true)) {
            $offset = $filter === 'first' ? 0 : 2;
            $labels = array_slice($labels, $offset, 2);
            $datasets = array_map(
                fn (array $dataset): array => ['label' => $dataset['label'], 'data' => array_slice($dataset['data'], $offset, 2)],
                $datasets,
            );
        }

        return ['labels' => $labels, 'datasets' => $datasets];
    }

    /** @return array<string, string> */
    public static function filterOptions(): array
    {
        return ['all' => 'All points', 'first' => 'First half', 'second' => 'Second half'];
    }

    /** @return list<array{label: string, value: string, description: string, color: string, values: list<float|int>}> */
    public static function sparklines(): array
    {
        return [
            ['label' => 'Deterministic line sparkline', 'value' => '$406.00', 'description' => 'Seven-point revenue fixture.', 'color' => 'success', 'values' => [2, 4, 6, 5, 7, 8, 9]],
            ['label' => 'Deterministic orders sparkline', 'value' => '2', 'description' => 'Seven-point orders fixture.', 'color' => 'info', 'values' => [0, 1, 0, 2, 1, 3, 2]],
        ];
    }
}
