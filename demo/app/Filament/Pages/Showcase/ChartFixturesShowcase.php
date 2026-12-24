<?php

namespace App\Filament\Pages\Showcase;

use App\Filament\Support\ChartFixtureCatalog;
use App\Filament\Support\ChartFixtureState;
use App\Filament\Widgets\ChartFixtureStatsOverviewWidget;
use App\Filament\Widgets\ChartFixtureWidget;
use Filament\Pages\Page;

final class ChartFixturesShowcase extends Page
{
    protected static bool $shouldRegisterNavigation = false;

    protected static ?string $title = 'Chart fixtures';

    protected string $view = 'filament.pages.showcase.chart-fixtures-showcase';

    public string $state = ChartFixtureState::DEFAULT;

    public function mount(): void
    {
        $this->state = ChartFixtureState::fromRequest(request())->value();
    }

    protected function getHeaderWidgets(): array
    {
        $widgets = [];

        foreach (ChartFixtureCatalog::KEYS as $key) {
            $widgets[] = ChartFixtureWidget::make([
                'fixtureKey' => $key,
                'fixtureState' => $this->state,
            ]);
        }

        $widgets[] = ChartFixtureStatsOverviewWidget::make(['fixtureState' => $this->state]);

        return $widgets;
    }

    public function getHeaderWidgetsColumns(): array
    {
        return ['default' => 1, 'md' => 2, 'xl' => 3];
    }
}
