<?php

namespace App\Filament\Widgets;

use App\Filament\Widgets\Concerns\LoadsImmediately;
use Filament\Widgets\Widget;

class ShowcaseCustomWidget extends Widget
{
    use LoadsImmediately;

    protected static bool $isDiscovered = false;

    protected int|string|array $columnSpan = 1;

    protected string $view = 'filament.widgets.showcase-custom-widget';
}
