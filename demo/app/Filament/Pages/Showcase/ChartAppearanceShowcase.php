<?php

namespace App\Filament\Pages\Showcase;

use App\Filament\Widgets\AppearanceBarChartWidget;
use App\Filament\Widgets\AppearanceLineChartWidget;
use App\Filament\Widgets\AppearancePointChartWidget;
use App\Filament\Widgets\CommerceStatsOverviewWidget;
use Filament\Pages\Page;

final class ChartAppearanceShowcase extends Page
{
    protected static bool $shouldRegisterNavigation = false;

    protected static ?string $title = 'Chart appearance';

    protected string $view = 'filament.pages.showcase.chart-appearance-showcase';

    protected function getHeaderWidgets(): array
    {
        return [AppearanceLineChartWidget::class, AppearanceBarChartWidget::class, AppearancePointChartWidget::class, CommerceStatsOverviewWidget::class];
    }
}
