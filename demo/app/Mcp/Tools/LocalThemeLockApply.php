<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\ResponseFactory;

final class LocalThemeLockApply extends LocalThemeStatusTool
{
    protected string $name = 'local_theme_lock_apply';

    protected string $description = 'Retrieve the confirmed result of a lock preview operation; browser confirmation is required.';

    public function schema(JsonSchema $schema): array
    {
        return ['operation_id' => $schema->string()->pattern('^[a-f0-9]{64}$')->required()];
    }

    public function handle(Request $request): ResponseFactory
    {
        return $this->operationStatus($request, false, ['lock-preview']);
    }
}
