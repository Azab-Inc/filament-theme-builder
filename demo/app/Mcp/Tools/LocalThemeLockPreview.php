<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\ResponseFactory;

final class LocalThemeLockPreview extends LocalThemeLockTool
{
    protected string $name = 'local_theme_lock_preview';

    protected string $description = 'Preview lock, unlock, or typed multi-value changes in the paired browser; no mutation occurs.';

    public function schema(JsonSchema $schema): array
    {
        return [...$this->themeSchema($schema), 'revision' => $schema->integer()->required(), 'action' => $schema->string()->enum(['lock', 'unlock', 'apply'])->required(), 'changes' => $schema->array()->items($schema->object())->required()];
    }

    public function handle(Request $request): ResponseFactory
    {
        return $this->safe(function () use ($request): array {
            $input = $this->input($request, ['pairing_id', 'theme_id', 'revision', 'action', 'changes']);
            if (! is_int($input['revision']) || $input['revision'] < 0 || ! in_array($input['action'], ['lock', 'unlock', 'apply'], true) || ! is_array($input['changes']) || count($input['changes']) < 1 || count($input['changes']) > 256) {
                throw new \InvalidArgumentException('invalid_input');
            }
            $seen = [];
            foreach ($input['changes'] as $change) {
                $keys = is_array($change) ? array_keys($change) : [];
                sort($keys);
                $expected = $input['action'] === 'apply' ? ['identity', 'value'] : ['identity'];
                sort($expected);
                if (! is_array($change) || $keys !== $expected || ! is_string($change['identity'] ?? null) || strlen($change['identity']) < 3 || strlen($change['identity']) > 256 || ! preg_match('/\A(?:foundation|theme)\.[A-Za-z0-9_.%~\-]+:(?:light|dark|shared)\z/', $change['identity']) || isset($seen[$change['identity']])) {
                    throw new \InvalidArgumentException('invalid_input');
                }
                $seen[$change['identity']] = true;
                if ($input['action'] === 'apply' && ! $this->boundedJsonValue($change['value'] ?? null)) {
                    throw new \InvalidArgumentException('invalid_input');
                }
            }
            $pairing = $this->boundedString($input['pairing_id'], 120);
            $theme = $this->boundedString($input['theme_id'], 120);
            $this->authorize($pairing);

            return $this->publish($pairing, $theme, 'lock-preview', ['schemaVersion' => 1, 'kind' => 'theme-lock', 'action' => $input['action'], 'themeId' => $theme, 'revision' => $input['revision'], 'changes' => array_values($input['changes'])], 'Theme lock preview');
        });
    }

    private function boundedJsonValue(mixed $value, int $depth = 0): bool
    {
        if ($depth > 8) {
            return false;
        }
        if ($value === null || is_bool($value)) {
            return true;
        }
        if (is_string($value)) {
            return strlen($value) <= 512;
        }
        if (is_int($value) || is_float($value)) {
            return is_finite((float) $value);
        }
        if (! is_array($value) || count($value) > 64) {
            return false;
        }
        foreach ($value as $entry) {
            if (! $this->boundedJsonValue($entry, $depth + 1)) {
                return false;
            }
        }

        return true;
    }
}
