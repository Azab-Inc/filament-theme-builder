<?php

namespace Tests\Feature\Filament\Showcase;

use App\Filament\Pages\Showcase\ChartAppearanceShowcase;
use App\Filament\Pages\Showcase\ChartFixturesShowcase;
use App\Filament\Support\ChartFixtureCatalog;
use App\Filament\Support\ChartFixtureState;
use App\Filament\Widgets\AppearanceBarChartWidget;
use App\Filament\Widgets\AppearanceLineChartWidget;
use App\Filament\Widgets\AppearancePointChartWidget;
use App\Filament\Widgets\ChartFixtureStatsOverviewWidget;
use App\Filament\Widgets\ChartFixtureWidget;
use App\Filament\Widgets\RevenueOrdersChartWidget;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Livewire\Livewire;
use ReflectionClass;
use Tests\TestCase;

final class ChartFixtureCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_chart_fixture_catalog_matches_widgets_and_builder_source(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        $builder = json_decode((string) file_get_contents(base_path('../builder/src/registry/filament-chart-fixtures.json')), true, 512, JSON_THROW_ON_ERROR);
        $demo = json_decode((string) file_get_contents(resource_path('theme-registry/filament-chart-fixtures.json')), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame($builder, $demo);
        $this->assertSame('ftb-demo-chart-fixtures@1', $builder['contract']);
        $this->assertSame(1, $builder['schemaVersion']);
        $this->assertLessThanOrEqual(16, count($builder['charts']));

        $widgets = [
            'revenue-orders' => RevenueOrdersChartWidget::class,
            'appearance-line' => AppearanceLineChartWidget::class,
            'appearance-bar' => AppearanceBarChartWidget::class,
            'appearance-point' => AppearancePointChartWidget::class,
        ];
        foreach ($widgets as $key => $class) {
            $fixture = $builder['charts'][$key] ?? null;
            $this->assertIsArray($fixture, 'Missing fixture for '.$key);
            $instance = Livewire::test($class)->instance();
            $type = new ReflectionClass($class);
            $getType = $type->getMethod('getType');
            $getData = $type->getMethod('getData');
            $data = $getData->invoke($instance);
            $this->assertSame($fixture['type'], $getType->invoke($instance));
            $this->assertSame($fixture['series'], array_column($data['datasets'], 'label'));
        }

        $page = new ChartAppearanceShowcase;
        $method = new ReflectionClass($page);
        $getHeaderWidgets = $method->getMethod('getHeaderWidgets');
        $headers = $getHeaderWidgets->invoke($page);
        $expected = array_map(fn (string $key): string => $widgets[$key], $builder['pages']['/demo/admin/chart-appearance-showcase']);
        $this->assertSame($expected, array_slice($headers, 0, count($expected)));
        $this->assertSame(['revenue-orders'], $builder['pages']['/demo/admin']);
    }

    public function test_fixture_page_catalog_covers_every_chart_type_and_bounded_demo_key_map(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        $builder = json_decode((string) file_get_contents(base_path('../builder/src/registry/filament-chart-fixtures.json')), true, 512, JSON_THROW_ON_ERROR);
        $keys = $builder['pages']['/demo/admin/chart-fixtures-showcase'];
        $this->assertSame(ChartFixtureCatalog::KEYS, $keys);
        $this->assertCount(8, $keys);

        $types = [];
        $seriesCounts = [];
        foreach ($keys as $key) {
            $fixture = $builder['charts'][$key];
            $definition = ChartFixtureCatalog::definition($key);
            $this->assertNotNull($definition);
            $this->assertSame($fixture['label'], $definition['label']);
            $this->assertSame($fixture['type'], $definition['type']);
            $this->assertSame($fixture['series'], array_column($definition['datasets'], 'label'));
            $types[] = $definition['type'];
            $seriesCounts[] = count($definition['datasets']);
        }
        $this->assertEqualsCanonicalizing(['line', 'bar', 'pie', 'doughnut', 'polarArea', 'radar', 'scatter', 'bubble'], $types);
        $this->assertContains(1, $seriesCounts);
        $this->assertTrue(collect($seriesCounts)->contains(fn (int $count): bool => $count > 1));

        $page = new ChartFixturesShowcase;
        $reflection = new ReflectionClass($page);
        $getHeaderWidgets = $reflection->getMethod('getHeaderWidgets');
        $widgets = $getHeaderWidgets->invoke($page);
        $this->assertCount(9, $widgets);
        foreach ($widgets as $index => $configuration) {
            $expected = $index < 8 ? ChartFixtureWidget::class : ChartFixtureStatsOverviewWidget::class;
            $this->assertSame($expected, $configuration->widget);
            if ($index < 8) {
                $this->assertSame($keys[$index], $configuration->getProperties()['fixtureKey']);
            }
        }
    }

    public function test_fixture_widgets_render_deterministic_data_and_native_states(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        foreach (ChartFixtureCatalog::KEYS as $key) {
            $default = Livewire::test(ChartFixtureWidget::class, ['fixtureKey' => $key, 'fixtureState' => 'default']);
            $instance = $default->instance();
            $reflection = new ReflectionClass($instance);
            $data = $reflection->getMethod('getData')->invoke($instance);
            $type = $reflection->getMethod('getType')->invoke($instance);
            $this->assertSame(ChartFixtureCatalog::definition($key)['type'], $type);
            $this->assertSame(ChartFixtureCatalog::fixtureData($key), $data);
            $default->assertSee(ChartFixtureCatalog::definition($key)['label']);

            $empty = Livewire::test(ChartFixtureWidget::class, ['fixtureKey' => $key, 'fixtureState' => ChartFixtureState::EMPTY]);
            $empty->assertSee('No deterministic chart data');
            $this->assertTrue($empty->instance()->isEmpty());

            $collapsed = Livewire::test(ChartFixtureWidget::class, ['fixtureKey' => $key, 'fixtureState' => ChartFixtureState::COLLAPSED]);
            $this->assertTrue($collapsed->instance()->isCollapsible());

            $filtered = Livewire::test(ChartFixtureWidget::class, ['fixtureKey' => $key, 'fixtureState' => ChartFixtureState::FILTERED, 'filter' => 'second']);
            $filteredData = (new ReflectionClass($filtered->instance()))->getMethod('getData')->invoke($filtered->instance());
            $this->assertSame(ChartFixtureCatalog::fixtureData($key, ChartFixtureState::FILTERED, 'second'), $filteredData);
            $this->assertLessThan(count($data['labels']), count($filteredData['labels']));

            $polling = Livewire::test(ChartFixtureWidget::class, ['fixtureKey' => $key, 'fixtureState' => ChartFixtureState::POLLING]);
            $polling->assertSeeHtml('wire:poll.2s="updateChartData"');
        }

        $stats = Livewire::test(ChartFixtureStatsOverviewWidget::class);
        $stats->assertSee('Deterministic line sparkline')
            ->assertSee('Deterministic orders sparkline')
            ->assertSee('fi-wi-stats-overview-stat-chart-bg-color', false);
        $this->assertSame(2, substr_count($stats->html(), 'fi-wi-stats-overview-stat-chart-bg-color'));
        $this->assertSame([2, 4, 6, 5, 7, 8, 9], ChartFixtureCatalog::sparklines()[0]['values']);
        $this->assertSame([0, 1, 0, 2, 1, 3, 2], ChartFixtureCatalog::sparklines()[1]['values']);
    }

    public function test_fixture_page_states_are_reachable_without_database_changes(): void
    {
        $this->seed();
        $this->actingAs(User::query()->where('email', 'user')->firstOrFail());

        DB::connection()->enableQueryLog();
        $default = $this->get('/demo/admin/chart-fixtures-showcase')->assertOk();
        $default->assertSee('data-chart-fixture-state="default"', false)
            ->assertSee('All eight Filament chart types')
            ->assertSee('Chart fixtures');

        foreach (ChartFixtureState::allowed() as $state) {
            $response = $this->get('/demo/admin/chart-fixtures-showcase?state='.$state)->assertOk();
            $response->assertSee('data-chart-fixture-state="'.$state.'"', false);
            if ($state === ChartFixtureState::EMPTY) {
                $response->assertSee('No deterministic chart data');
            }
            if ($state === ChartFixtureState::POLLING) {
                $response->assertSeeHtml('wire:poll.2s="updateChartData"');
            }
            if ($state === ChartFixtureState::COLLAPSED) {
                $response->assertSee('fi-collapsible', false);
            }
            if ($state === ChartFixtureState::FILTERED) {
                $response->assertSee('Second half');
            }
        }
        $fallback = $this->get('/demo/admin/chart-fixtures-showcase?state=%3Cscript%3E')->assertOk();
        $fallback->assertSee('data-chart-fixture-state="default"', false)->assertSee('Current fixture state: default');

        $writes = collect(DB::connection()->getQueryLog())
            ->filter(fn (array $query): bool => preg_match('/^(insert|update|delete|replace|alter|create|drop|truncate)\s/i', trim($query['query'])) === 1);
        $this->assertCount(0, $writes);
    }
}
