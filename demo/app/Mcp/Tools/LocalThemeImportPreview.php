<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use App\Mcp\ThemeRelay\OperationPayloadLifecycle;
use App\Mcp\ThemeRelay\OperationStore;
use App\Mcp\ThemeRelay\RelayLimits;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\ResponseFactory;

final class LocalThemeImportPreview extends LocalThemeTool
{
    protected string $name = 'local_theme_import_preview';

    protected string $description = 'Submit a complete validated schema-10 theme document to the paired browser for preview. Preserve the canonical document and its foundations.explicitPaths provenance metadata: every changed foundation leaf must include its exact path (for example surfaces.page.dark, surfaces.page.light, palettes.primary.base, or palettes.primary.dark.base), otherwise the value remains inherited and may not render in that mode. Do not add top-level mirrors such as colors.primary to foundations.explicitPaths. This creates one pending confirmation operation and never applies it; reuse its exact operation_id with local_theme_import_status, wait while pending for browser confirmation, and never submit a duplicate. Continue only on approved or rejected with the returned next step.';

    public function schema(JsonSchema $schema): array
    {
        return ['pairing_id' => $schema->string()->pattern('^[a-zA-Z0-9_-]{1,120}$')->max(120)->required(),
            'raw_json' => $schema->string()->description('Complete canonical schema-10 JSON. Preserve unrelated fields and foundations.explicitPaths; add the exact changed foundation leaf path for every mode-specific value, such as surfaces.page.dark for a dark page override. Do not put colors.primary or other top-level mirrors in foundations.explicitPaths.')->min(1)->max(RelayLimits::MAX_THEME_BYTES)->required(),
            'filename' => $schema->string()->enum(['filament-theme.json'])->required(),
            'proposed_name' => $schema->string()->min(1)->max(120)->required()];
    }

    public function handle(Request $request): ResponseFactory
    {
        return $this->safe(function () use ($request): array {
            $input = $this->input($request, ['pairing_id', 'raw_json', 'filename', 'proposed_name']);
            $pairing = $this->boundedString($input['pairing_id'], 120);
            $raw = $this->boundedString($input['raw_json'], RelayLimits::MAX_THEME_BYTES);
            $filename = $this->boundedString($input['filename'], 64);
            $name = $this->boundedString($input['proposed_name'], 120);
            if ($filename !== 'filament-theme.json' || ! mb_check_encoding($raw, 'UTF-8') || strlen($raw) > RelayLimits::MAX_THEME_BYTES) {
                throw new \InvalidArgumentException('invalid_input');
            }
            $this->authorize($pairing);
            $digest = hash('sha256', $raw);
            $operations = app(OperationStore::class);
            $id = $operations->create('import', $pairing, $this->scope->processId, $digest);
            if (! app(OperationPayloadLifecycle::class)->publish($id, $pairing, $this->scope->processId, $raw, $filename, $name)) {
                throw new \RuntimeException('pairing_required');
            }

            return ['operation_id' => $id, 'kind' => 'import', 'status' => 'pending'];
        });
    }
}
