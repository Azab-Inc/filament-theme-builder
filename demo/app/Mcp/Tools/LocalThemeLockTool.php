<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use App\Mcp\ThemeRelay\OperationPayloadLifecycle;
use App\Mcp\ThemeRelay\OperationStore;
use App\Mcp\ThemeRelay\RelayLimits;
use Illuminate\Contracts\JsonSchema\JsonSchema;

abstract class LocalThemeLockTool extends LocalThemeTool
{
    /** @return array<string, mixed> */
    protected function themeSchema(JsonSchema $schema): array
    {
        return ['pairing_id' => $schema->string()->pattern('^[a-zA-Z0-9_-]{1,120}$')->required(), 'theme_id' => $schema->string()->pattern('^[a-zA-Z0-9_-]{1,120}$')->required()];
    }

    /** @param array<string, mixed> $payload
     * @return array<string, string>
     */
    protected function publish(string $pairing, string $themeId, string $kind, array $payload, string $label): array
    {
        $encoded = json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
        if (strlen($encoded) > RelayLimits::MAX_THEME_BYTES) {
            throw new \InvalidArgumentException('invalid_input');
        }
        $id = app(OperationStore::class)->create($kind, $pairing, $this->scope->processId, hash('sha256', $encoded), $themeId);
        if (! app(OperationPayloadLifecycle::class)->publish($id, $pairing, $this->scope->processId, $encoded, 'filament-theme-lock.json', $label)) {
            throw new \RuntimeException('pairing_required');
        }

        return ['operation_id' => $id, 'kind' => $kind, 'status' => 'pending', 'boundary' => 'paired_browser_same_registry'];
    }
}
