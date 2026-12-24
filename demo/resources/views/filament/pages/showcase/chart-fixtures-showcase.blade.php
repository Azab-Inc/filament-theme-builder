<x-filament-panels::page>
    <div data-chart-fixture-state="{{ $state }}">
        <x-filament::section
            heading="Chart fixture states"
            description="All eight Filament chart types and stats sparklines use deterministic presentation-only fixtures. Demo dashboard data is unchanged."
        >
            <p class="text-sm text-gray-600 dark:text-gray-300">
                Single-series: line, pie, doughnut, polar area, scatter. Multi-series: bar, radar, bubble.
            </p>
            <nav aria-label="Chart fixture states" class="mt-4 flex flex-wrap gap-2">
                @foreach (\App\Filament\Support\ChartFixtureState::allowed() as $availableState)
                    <a
                        href="{{ \App\Filament\Pages\Showcase\ChartFixturesShowcase::getUrl($availableState === 'default' ? [] : ['state' => $availableState]) }}"
                        @class(['fi-btn', 'fi-color-primary' => $state === $availableState])
                    >{{ $availableState }}</a>
                @endforeach
            </nav>
            <p class="mt-3 text-sm text-gray-600 dark:text-gray-300">Current fixture state: {{ $state }}</p>
        </x-filament::section>
    </div>
</x-filament-panels::page>
