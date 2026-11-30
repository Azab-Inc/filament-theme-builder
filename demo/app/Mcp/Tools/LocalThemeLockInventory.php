<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\ResponseFactory;

final class LocalThemeLockInventory extends LocalThemeLockTool
{
    protected string $name = 'local_theme_lock_inventory';

    protected string $description = 'Read the editable lock inventory from the paired browser registry.';

    public function schema(JsonSchema $schema): array
    {
        return $this->themeSchema($schema);
    }

    public function handle(Request $request): ResponseFactory
    {
        return $this->safe(function () use ($request): array {
            $input = $this->input($request, ['pairing_id', 'theme_id']);
            $pairing = $this->boundedString($input['pairing_id'], 120);
            $theme = $this->boundedString($input['theme_id'], 120);
            $this->authorize($pairing);

            return $this->publish($pairing, $theme, 'lock-inventory', ['schemaVersion' => 1, 'kind' => 'theme-lock', 'action' => 'inventory', 'themeId' => $theme], 'Theme lock inventory');
        });
    }
}
