<?php

namespace App\Filament\Widgets;

use App\Filament\Widgets\Concerns\LoadsImmediately;
use Filament\Widgets\ChartWidget;

final class AppearancePointChartWidget extends ChartWidget
{
    use LoadsImmediately;

    protected static bool $isDiscovered = false;

    protected ?string $heading = 'Point showcase';

    protected ?string $pollingInterval = null;

    protected function getData(): array
    {
        return [
            'labels' => ['A', 'B', 'C', 'D'],
            'datasets' => [
                [
                    'label' => 'Scatter points',
                    'data' => [
                        ['x' => 1, 'y' => 2, 'r' => 6],
                        ['x' => 2, 'y' => 4, 'r' => 8],
                        ['x' => 3, 'y' => 3, 'r' => 5],
                        ['x' => 4, 'y' => 6, 'r' => 9],
                    ],
                ],
                [
                    'label' => 'Weighted points',
                    'data' => [
                        ['x' => 1, 'y' => 4, 'r' => 7],
                        ['x' => 2, 'y' => 2, 'r' => 5],
                        ['x' => 3, 'y' => 5, 'r' => 8],
                        ['x' => 4, 'y' => 3, 'r' => 6],
                    ],
                ],
            ],
        ];
    }

    protected function getType(): string
    {
        return 'scatter';
    }
}
