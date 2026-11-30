<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\ResponseFactory;

final class LocalThemeLockRead extends LocalThemeLockTool
{
    protected string $name = 'local_theme_lock_read';

    protected string $description = 'Read effective values and lock records for canonical identities from the paired browser.';

    public function schema(JsonSchema $schema): array
    {
        return [...$this->themeSchema($schema), 'identities' => $schema->array()->items($schema->string())->required()];
    }

    public function handle(Request $request): ResponseFactory
    {
        return $this->safe(function () use ($request): array {
            $input = $this->input($request, ['pairing_id', 'theme_id', 'identities']);
            if (! is_array($input['identities']) || count($input['identities']) < 1 || count($input['identities']) > 256 || array_filter($input['identities'], fn ($identity): bool => ! is_string($identity) || strlen($identity) > 256)) {
                throw new \InvalidArgumentException('invalid_input');
            } $pairing = $this->boundedString($input['pairing_id'], 120);
            $theme = $this->boundedString($input['theme_id'], 120);
            $this->authorize($pairing);

            return $this->publish($pairing, $theme, 'lock-read', ['schemaVersion' => 1, 'kind' => 'theme-lock', 'action' => 'read', 'themeId' => $theme, 'identities' => array_values($input['identities'])], 'Theme lock read');
        });
    }
}
