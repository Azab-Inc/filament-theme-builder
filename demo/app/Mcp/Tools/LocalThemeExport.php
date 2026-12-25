<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use App\Mcp\ThemeRelay\OperationPayloadLifecycle;
use App\Mcp\ThemeRelay\OperationStore;
use App\Mcp\ThemeRelay\ThemeExportQueryValidator;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\ResponseFactory;

final class LocalThemeExport extends LocalThemeTool
{
    protected string $name = 'local_theme_export';

    protected string $description = 'Read a theme from the paired browser. The default json format returns current canonical theme context; preserve it before constructing mutations. Optional vanilla or tailwind format with minimal or fully-explicit strategy returns CSS source, errors and warnings from the same exporter as the UI, without changing the draft. Optional panel-provider-snippet and panel-provider-example formats return portable PHP from the requesting draft; installation-guidance returns tailored guidance and accepts optional syntax (vanilla or tailwind) and strategy (minimal or fully-explicit). Tailwind source requires compilation with Tailwind CSS 4. Drafts with non-empty custom CSS remain unsupported through MCP. Returns one operation_id: reuse that exact ID with local_theme_operation_status until approved or rejected. Pending is not success; never duplicate an export. JSON, snippet and complete-example do not accept syntax or strategy.';

    public function schema(JsonSchema $schema): array
    {
        return ['pairing_id' => $schema->string()->pattern('^[a-zA-Z0-9_-]{1,120}$')->max(120)->required(),
            'theme_id' => $schema->string()->pattern('^[a-zA-Z0-9_-]{1,120}$')->max(120)->required(),
            'format' => $schema->string()->enum(['json', 'vanilla', 'tailwind', 'panel-provider-snippet', 'panel-provider-example', 'installation-guidance']),
            'strategy' => $schema->string()->enum(['minimal', 'fully-explicit']),
            'syntax' => $schema->string()->enum(['vanilla', 'tailwind'])];
    }

    public function handle(Request $request): ResponseFactory
    {
        return $this->safe(function () use ($request): array {
            $input = $request->all();
            $pairing = $this->boundedString($input['pairing_id'] ?? null, 120);
            $theme = $this->boundedString($input['theme_id'] ?? null, 120);
            $this->authorize($pairing);
            $options = ThemeExportQueryValidator::validate($input);
            if ($options['format'] !== 'json') {
                $intent = match ($options['format']) {
                    'vanilla', 'tailwind' => ['schemaVersion' => 1, 'kind' => 'theme-css-export', 'syntax' => $options['format'], 'strategy' => $options['strategy']],
                    'installation-guidance' => ['schemaVersion' => 1, 'kind' => 'theme-handoff-export', 'output' => 'guidance', 'syntax' => $options['syntax'], 'strategy' => $options['strategy']],
                    'panel-provider-snippet' => ['schemaVersion' => 1, 'kind' => 'theme-handoff-export', 'output' => 'snippet'],
                    default => ['schemaVersion' => 1, 'kind' => 'theme-handoff-export', 'output' => 'complete-example'],
                };
                $payload = json_encode($intent, JSON_THROW_ON_ERROR);
                $operation = app(OperationStore::class)->create('export', $pairing, $this->scope->processId, hash('sha256', $payload), $theme);
                if (! app(OperationPayloadLifecycle::class)->publish($operation, $pairing, $this->scope->processId, $payload, 'filament-theme-intent.json', 'Read theme export')) {
                    throw new \RuntimeException('pairing_required');
                }

                return ['operation_id' => $operation, 'kind' => 'export', 'status' => 'pending'];
            }
            $operation = app(OperationStore::class)->create('export', $pairing, $this->scope->processId,
                hash('sha256', 'export:'.$pairing.':'.$theme), $theme);

            return ['operation_id' => $operation, 'kind' => 'export', 'status' => 'pending'];
        });
    }
}
