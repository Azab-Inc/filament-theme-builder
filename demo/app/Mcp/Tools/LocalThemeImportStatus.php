<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\ResponseFactory;

final class LocalThemeImportStatus extends LocalThemeStatusTool
{
    protected string $name = 'local_theme_import_status';

    protected string $description = 'Poll the browser-confirmed import operation using the exact operation_id returned by local_theme_import_preview. Reuse that ID, wait while pending, and do not create a duplicate preview. Continue only on approved (verify persistence) or rejected (report the error and next step); pending is not success.';

    public function schema(JsonSchema $schema): array
    {
        return ['operation_id' => $schema->string()->pattern('^[a-f0-9]{64}$')->required()];
    }

    public function handle(Request $request): ResponseFactory
    {
        return $this->operationStatus($request, true);
    }
}
