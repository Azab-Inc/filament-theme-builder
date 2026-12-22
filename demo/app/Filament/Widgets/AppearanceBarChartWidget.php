<?php

namespace App\Filament\Widgets;

final class AppearanceBarChartWidget extends AppearanceLineChartWidget
{
    protected ?string $heading = 'Native bar appearance';

    protected function getType(): string
    {
        return 'bar';
    }
}
