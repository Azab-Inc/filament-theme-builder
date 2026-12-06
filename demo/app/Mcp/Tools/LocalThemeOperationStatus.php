<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\ResponseFactory;

final class LocalThemeOperationStatus extends LocalThemeStatusTool
{
    protected string $name = 'local_theme_operation_status';

    protected string $description = 'Poll a paired browser operation by reusing the exact operation_id returned by local_theme_list, local_theme_export, local_theme_import_preview, or another async tool. Wait while status is pending, without creating another operation; pending is not success. Continue only on approved (use the result or next status tool) or rejected (report the error and clear next step).';

    public function schema(JsonSchema $schema): array
    {
        return ['operation_id' => $schema->string()->pattern('^[a-f0-9]{64}$')->required()];
    }

    public function handle(Request $request): ResponseFactory
    {
        return $this->operationStatus($request, false);
    }
}
