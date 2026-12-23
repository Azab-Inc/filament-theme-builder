<?php

namespace Tests\Feature\Filament\Showcase;

use App\Filament\Pages\Showcase\ChartAppearanceShowcase;
use App\Filament\Widgets\AppearanceBarChartWidget;
use App\Filament\Widgets\AppearanceLineChartWidget;
use App\Filament\Widgets\AppearancePointChartWidget;
use App\Filament\Widgets\RevenueOrdersChartWidget;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
}
