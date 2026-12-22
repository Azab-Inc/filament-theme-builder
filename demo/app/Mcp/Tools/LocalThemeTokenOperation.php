<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use App\Mcp\ThemeRelay\OperationPayloadLifecycle;
use App\Mcp\ThemeRelay\OperationStore;
use App\Mcp\ThemeRelay\RelayLimits;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\ResponseFactory;

final class LocalThemeTokenOperation extends LocalThemeTool
{
    protected string $name = 'local_theme_token_operation';

    protected string $description = 'Discover or perform one supported theme operation through the paired browser domain boundary. Async read and mutation responses return one operation_id: reuse that exact ID with local_theme_operation_status, wait while pending, never issue duplicates, and continue only after approved or rejected with the returned next step.';

    public function schema(JsonSchema $schema): array
    {
        return [
            'pairing_id' => $schema->string()->pattern('^[a-zA-Z0-9_-]{1,120}$')->required(),
            'action' => $schema->string()->enum(['discover', 'read', 'preview', 'set', 'reset', 'link', 'unlink', 'create-color', 'create-palette', 'update', 'remove', 'apply-values'])->required(),
            'target' => $schema->object(),
            'mode' => $schema->string()->enum(['light', 'dark']),
            'value' => $schema->anyOf(fn (JsonSchema $schema): array => [$schema->string()->max(512), $schema->boolean(), $schema->number()]),
            'proposed_name' => $schema->string()->min(1)->max(120),
            'theme_id' => $schema->string()->pattern('^[a-zA-Z0-9_-]{1,120}$')->max(120),
        ];
    }

    public function handle(Request $request): ResponseFactory
    {
        return $this->safe(function () use ($request): array {
            $input = $request->all();
            $pairing = $this->boundedString($input['pairing_id'] ?? null, 120);
            $this->authorize($pairing);
            $action = $this->boundedString($input['action'] ?? null, 16);
            $actions = ['discover', 'read', 'preview', 'set', 'reset', 'link', 'unlink', 'create-color', 'create-palette', 'update', 'remove', 'apply-values'];
            if (! in_array($action, $actions, true)) {
                throw new \InvalidArgumentException('invalid_action');
            }
            if ($action === 'discover') {
                $payload = json_encode(['schemaVersion' => 1, 'kind' => 'theme-discovery'], JSON_THROW_ON_ERROR);
                $operation = app(OperationStore::class)->create('export', $pairing, $this->scope->processId, hash('sha256', $payload));
                if (! app(OperationPayloadLifecycle::class)->publish($operation, $pairing, $this->scope->processId, $payload, 'filament-theme-intent.json', 'Discover theme capabilities')) {
                    throw new \RuntimeException('pairing_required');
                }

                return ['operation_id' => $operation, 'kind' => 'export', 'status' => 'pending'];
            }
            $target = $input['target'] ?? null;
            if ($action === 'read') {
                if (! is_array($target)) {
                    throw new \InvalidArgumentException('invalid_target');
                }
                $theme = $this->boundedString($input['theme_id'] ?? null, 120);
                $payload = json_encode(['schemaVersion' => 1, 'kind' => 'theme-intent', 'action' => 'read', 'target' => $target, ...(array_key_exists('mode', $input) ? ['mode' => $input['mode']] : [])], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
                $operation = app(OperationStore::class)->create('export', $pairing, $this->scope->processId, hash('sha256', $payload), $theme);
                if (! app(OperationPayloadLifecycle::class)->publish($operation, $pairing, $this->scope->processId, $payload, 'filament-theme-intent.json', 'Read theme value')) {
                    throw new \RuntimeException('pairing_required');
                }

                return ['operation_id' => $operation, 'kind' => 'export', 'status' => 'pending', 'target' => $target];
            }
            if (! is_array($target)) {
                throw new \InvalidArgumentException('invalid_target');
            }
            $intentAction = $action === 'preview' ? (array_key_exists('value', $input) ? 'set' : 'reset') : $action;
            if (in_array($intentAction, ['create-color', 'create-palette', 'update', 'set'], true) && ! array_key_exists('value', $input)) {
                throw new \InvalidArgumentException('missing_value');
            }
            $payloadData = ['schemaVersion' => 1, 'kind' => 'theme-intent', 'action' => $intentAction, 'target' => $target];
            if (array_key_exists('mode', $input)) {
                $payloadData['mode'] = $input['mode'];
            }
            if (array_key_exists('value', $input)) {
                $payloadData['value'] = $input['value'];
            }
            $payload = json_encode($payloadData, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
            if (strlen($payload) > RelayLimits::MAX_THEME_BYTES) {
                throw new \InvalidArgumentException('invalid_input');
            }
            $id = app(OperationStore::class)->create('import', $pairing, $this->scope->processId, hash('sha256', $payload));
            if (! app(OperationPayloadLifecycle::class)->publish($id, $pairing, $this->scope->processId, $payload, 'filament-theme-intent.json', (string) ($input['proposed_name'] ?? 'Token operation'))) {
                throw new \RuntimeException('pairing_required');
            }

            return ['operation_id' => $id, 'kind' => 'import', 'status' => 'pending', 'action' => $action, 'boundary' => 'browser_preview_and_revision_grant'];
        });
    }
}
