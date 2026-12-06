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

    protected string $instructions = <<<'MARKDOWN'
        Use this local browser-paired workflow for theme requests: call local_theme_pair with the user-provided pairing ID and wait for approved; call local_theme_list or local_theme_export to obtain current canonical context; use local_theme_token_operation discover/read when target capabilities or values are needed; prefer supported token-operation preview/set/reset mutations for ordinary edits, and use local_theme_import_preview only with an exact complete canonical document from the paired browser; wait for the browser owner to confirm; then poll local_theme_import_status or local_theme_operation_status until approved or rejected. Never claim a mutation succeeded while it is pending, and do not ask the caller to provide schema JSON when the paired browser can provide canonical context.
    MARKDOWN;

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
