<?php

namespace App\Filament\Widgets;

use App\Filament\Widgets\Concerns\LoadsImmediately;
use Filament\Widgets\ChartWidget;

class AppearanceLineChartWidget extends ChartWidget
{
    use LoadsImmediately;

    protected static bool $isDiscovered = false;

    protected ?string $heading = 'Native fallback appearance';

    protected ?string $pollingInterval = null;

    protected function getData(): array
    {
        return ['labels' => ['Mon', 'Tue', 'Wed', 'Thu'], 'datasets' => [
            ['label' => 'Native series', 'data' => [2, 5, 3, 7], 'fill' => true],
            ['label' => 'Explicit series', 'data' => [1, 3, 2, 4], 'borderColor' => '#d97706', 'backgroundColor' => '#fef3c7'],
        ]];
    }

    protected function getType(): string
    {
        return 'line';
    }
}
