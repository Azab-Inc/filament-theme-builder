<?php

namespace App\Filament\Widgets;

use App\Filament\Support\ChartFixtureCatalog;
use App\Filament\Support\ChartFixtureState;
use App\Filament\Widgets\Concerns\LoadsImmediately;
use Filament\Widgets\StatsOverviewWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;

final class ChartFixtureStatsOverviewWidget extends StatsOverviewWidget
{
    use LoadsImmediately;

    protected static bool $isDiscovered = false;

    public string $fixtureState = ChartFixtureState::DEFAULT;

    protected int|string|array $columnSpan = 'full';

    protected ?string $heading = 'Chart fixture sparklines';

    protected ?string $description = 'Deterministic stats sparkline fixtures.';

    protected int|array|null $columns = ['@xl' => 3, '!@lg' => 3];

    /** @return array<int, Stat> */
    protected function getStats(): array
    {
        if ($this->fixtureState === ChartFixtureState::EMPTY) {
            return array_map(
                fn (array $sparkline): Stat => Stat::make($sparkline['label'], null)
                    ->placeholder('No sparkline data')
                    ->description('Empty sparkline fixture.')
                    ->color($sparkline['color']),
                ChartFixtureCatalog::sparklines(),
            );
        }

        return array_map(
            fn (array $sparkline): Stat => Stat::make($sparkline['label'], $sparkline['value'])
                ->placeholder('No sparkline data')
                ->description($sparkline['description'])
                ->chart($sparkline['values'])
                ->color($sparkline['color']),
            ChartFixtureCatalog::sparklines(),
        );
    }

    protected function getPollingInterval(): ?string
    {
        return null;
    }
}
