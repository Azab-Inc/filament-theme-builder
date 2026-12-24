<?php

namespace Tests\Fixtures\Charts;

use App\Filament\Concerns\InteractsWithFilamentThemeCharts;

final class ConsumerChart
{
    use InteractsWithFilamentThemeCharts;

    /** @var list<string> */
    public array $reports = [];

    protected function themeChartReport(string $message): void
    {
        $this->reports[] = $message;
    }

    public function type(string $key, string $default): string
    {
        return $this->themeChartType($key, $default);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function data(array $data, string $key): array
    {
        return $this->themeChartData($data, $key);
    }

    public function assets(): string
    {
        return $this->themeChartAssets();
    }
}
