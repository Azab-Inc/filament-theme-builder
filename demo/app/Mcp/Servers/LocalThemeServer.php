<?php

declare(strict_types=1);

namespace App\Mcp\Servers;

use App\Mcp\Tools\LocalPaddingDiscover;
use App\Mcp\Tools\LocalPaddingPreview;
use App\Mcp\Tools\LocalPaddingRead;
use App\Mcp\Tools\LocalPaddingReset;
use App\Mcp\Tools\LocalPaddingSet;
use App\Mcp\Tools\LocalThemeDisconnect;
use App\Mcp\Tools\LocalThemeExport;
use App\Mcp\Tools\LocalThemeImportPreview;
use App\Mcp\Tools\LocalThemeImportStatus;
use App\Mcp\Tools\LocalThemeList;
use App\Mcp\Tools\LocalThemeLockApply;
use App\Mcp\Tools\LocalThemeLockInventory;
use App\Mcp\Tools\LocalThemeLockPreview;
use App\Mcp\Tools\LocalThemeLockRead;
use App\Mcp\Tools\LocalThemeOperationStatus;
use App\Mcp\Tools\LocalThemePair;
use App\Mcp\Tools\LocalThemeTokenOperation;
use Laravel\Mcp\Server;

final class LocalThemeServer extends Server
{
    protected string $name = 'Filament Theme Builder Local';

    protected string $version = '1.0.0';

    protected array $tools = [
        LocalThemePair::class,
        LocalThemeList::class,
        LocalThemeExport::class,
        LocalThemeImportPreview::class,
        LocalThemeImportStatus::class,
        LocalThemeOperationStatus::class,
        LocalThemeDisconnect::class,
        LocalThemeTokenOperation::class,
        LocalThemeLockInventory::class,
        LocalThemeLockRead::class,
        LocalThemeLockPreview::class,
        LocalThemeLockApply::class,
        LocalPaddingDiscover::class,
        LocalPaddingPreview::class,
        LocalPaddingSet::class,
        LocalPaddingReset::class,
        LocalPaddingRead::class,
    ];
}
