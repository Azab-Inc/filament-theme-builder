<?php

namespace App\Filament\Widgets;

use App\Filament\Support\ChartFixtureCatalog;
use App\Filament\Support\ChartFixtureState;
use App\Filament\Widgets\Concerns\LoadsImmediately;
use Filament\Widgets\ChartWidget;

final class ChartFixtureWidget extends ChartWidget
{
    use LoadsImmediately;

    protected static bool $isDiscovered = false;

    public string $fixtureKey = 'fixture-line';

    public string $fixtureState = ChartFixtureState::DEFAULT;

    /** @return array{labels: list<string>, datasets: list<array{label: string, data: list<int|array{x: float|int, y: float|int, r?: float|int}>}>} */
    protected function getData(): array
    {
        return ChartFixtureCatalog::fixtureData($this->fixtureKey, $this->fixtureState, $this->filter);
    }

    protected function getType(): string
    {
        return ChartFixtureCatalog::definition($this->fixtureKey)['type'] ?? 'line';
    }

    public function getHeading(): string
    {
        return ChartFixtureCatalog::definition($this->fixtureKey)['label'] ?? 'Chart fixture';
    }

    public function getDescription(): string
    {
        return match ($this->fixtureState) {
            ChartFixtureState::EMPTY => 'Empty chart fixture.',
            ChartFixtureState::COLLAPSED => 'Collapsible chart fixture. Use the section toggle.',
            ChartFixtureState::FILTERED => 'Filtered chart fixture. Choose a filter range.',
            ChartFixtureState::POLLING => 'Polling chart fixture. Updates every 2 seconds.',
            default => 'Deterministic data for '.$this->fixtureKey.'.',
        };
    }

    public function isCollapsible(): bool
    {
        return $this->fixtureState === ChartFixtureState::COLLAPSED;
    }

    public function isEmpty(): bool
    {
        return $this->fixtureState === ChartFixtureState::EMPTY || parent::isEmpty();
    }

    /** @return array<string, string>|null */
    protected function getFilters(): ?array
    {
        return $this->fixtureState === ChartFixtureState::FILTERED ? ChartFixtureCatalog::filterOptions() : null;
    }

    protected function getPollingInterval(): ?string
    {
        return $this->fixtureState === ChartFixtureState::POLLING ? '2s' : null;
    }

    public function getEmptyStateHeading(): string
    {
        return 'No deterministic chart data';
    }

    public function getEmptyStateDescription(): string
    {
        return 'This fixture intentionally renders the native chart empty state.';
    }
}
