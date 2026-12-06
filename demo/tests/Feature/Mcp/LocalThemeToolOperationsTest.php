<?php

declare(strict_types=1);

namespace Tests\Feature\Mcp;

use App\Mcp\Servers\LocalThemeServer;
use App\Mcp\ThemeRelay\ProcessScope;
use App\Mcp\ThemeRelay\RelayLifecycle;
use App\Mcp\ThemeRelay\RelayStore;
use App\Mcp\Tools\LocalThemeImportPreview;
use App\Mcp\Tools\LocalThemeImportStatus;
use App\Mcp\Tools\LocalThemeList;
use App\Mcp\Tools\LocalThemeLockInventory;
use App\Mcp\Tools\LocalThemeLockPreview;
use App\Mcp\Tools\LocalThemeOperationStatus;
use App\Mcp\Tools\LocalThemePair;
use App\Mcp\Tools\LocalThemeTokenOperation;

final class LocalThemeToolOperationsTest extends LocalThemeToolTestCase
{
    public function test_lock_inventory_operation_is_visible_to_the_same_stdio_process(): void
    {
        $this->approveBrowserPair('pair-lock-status', 'lock-status-session');
        LocalThemeServer::tool(LocalThemePair::class, ['pairing_id' => 'pair-lock-status']);
        LocalThemeServer::tool(LocalThemeLockInventory::class, ['pairing_id' => 'pair-lock-status', 'theme_id' => 'theme-1'])
            ->assertStructuredContent(fn ($json) => $json->whereType('operation_id', 'string')->etc());
        $operation = substr((string) collect(app(RelayStore::class)->keys('operation-'))->last(), 10);
        $statusResponse = LocalThemeServer::tool(LocalThemeOperationStatus::class, ['operation_id' => $operation]);
        $statusResponse->assertStructuredContent(fn ($json) => $json->where('status', 'pending')->etc());
    }

    public function test_lock_preview_rejects_unknown_keys_duplicate_identities_and_unbounded_values(): void
    {
        $this->approveBrowserPair('pair-lock-validation', 'lock-validation-session');
        foreach ([
            ['identity' => 'foundation.surfaces.page:light', 'unexpected' => true],
            ['identity' => 'foundation.surfaces.page:light', 'value' => null],
        ] as $changes) {
            LocalThemeServer::tool(LocalThemeLockPreview::class, ['pairing_id' => 'pair-lock-validation', 'theme_id' => 'theme-1', 'revision' => 1, 'action' => 'apply', 'changes' => [$changes, $changes]])
                ->assertStructuredContent(['error' => 'pairing_required']);
        }
    }

    public function test_pairing_is_idempotent_only_for_the_bound_process(): void
    {
        $this->approveBrowserPair('pair-one', 'session-one');
        $approved = ['pairing_id' => 'pair-one', 'status' => 'approved', 'expires_at' => $this->pairExpiry('pair-one')];
        LocalThemeServer::tool(LocalThemePair::class, ['pairing_id' => 'pair-one'])->assertStructuredContent($approved);
        LocalThemeServer::tool(LocalThemePair::class, ['pairing_id' => 'pair-one'])->assertStructuredContent($approved);
        $this->app->instance(ProcessScope::class, new ProcessScope('another-mcp-process'));
        LocalThemeServer::tool(LocalThemePair::class, ['pairing_id' => 'pair-one'])
            ->assertStructuredContent(['error' => 'pairing_required']);
    }

    public function test_unknown_pairing_returns_only_the_generic_credential_error(): void
    {
        LocalThemeServer::tool(LocalThemePair::class, ['pairing_id' => 'unknown'])
            ->assertStructuredContent(['error' => 'pairing_required']);
    }

    public function test_expired_pairing_is_not_reported_as_pending(): void
    {
        app(RelayLifecycle::class)->createPendingPairing(
            'pair-expired', 'session-expired', hash('sha256', str_repeat('a', 64)));
        $pair = json_decode((string) app(RelayStore::class)->read('pairing-pair-expired'), true);
        $pair['expiresAt'] = 1;
        app(RelayStore::class)->atomicWrite('pairing-pair-expired', json_encode($pair));

        LocalThemeServer::tool(LocalThemePair::class, ['pairing_id' => 'pair-expired'])
            ->assertStructuredContent(['error' => 'pairing_required']);
    }

    public function test_list_is_async_and_operation_status_is_process_scoped(): void
    {
        $this->approved('pair-list', 'session-list');
        LocalThemeServer::tool(LocalThemeList::class, ['pairing_id' => 'pair-list'])
            ->assertStructuredContent(fn ($json) => $json->where('kind', 'list')->where('status', 'pending')->has('operation_id')->etc());
        $id = $this->operationId();
        LocalThemeServer::tool(LocalThemeOperationStatus::class, ['operation_id' => $id])
            ->assertStructuredContent(['operation_id' => $id, 'kind' => 'list', 'status' => 'pending']);
        LocalThemeServer::tool(LocalThemeImportStatus::class, ['operation_id' => $id])
            ->assertStructuredContent(['error' => 'pairing_required']);
        $this->app->instance(ProcessScope::class, new ProcessScope('unrelated-process'));
        LocalThemeServer::tool(LocalThemeOperationStatus::class, ['operation_id' => $id])
            ->assertStructuredContent(['error' => 'pairing_required']);
    }

    public function test_import_preview_stores_bounded_bytes_without_returning_or_applying_them(): void
    {
        $this->approved('pair-import', 'session-import');
        $raw = '{"secret":"do-not-return","schemaVersion":4}';
        LocalThemeServer::tool(LocalThemeImportPreview::class, ['pairing_id' => 'pair-import', 'raw_json' => $raw,
            'filename' => 'filament-theme.json', 'proposed_name' => 'Proposed'])
            ->assertStructuredContent(fn ($json) => $json->where('kind', 'import')->where('status', 'pending')->has('operation_id')->etc())
            ->assertDontSee($raw)->assertDontSee('do-not-return');
        $id = $this->operationId();
        self::assertSame($raw, app(RelayStore::class)->read('payload-'.$id));
        LocalThemeServer::tool(LocalThemeImportStatus::class, ['operation_id' => $id])
            ->assertStructuredContent(['operation_id' => $id, 'kind' => 'import', 'status' => 'pending']);
    }

    public function test_top_navigation_theme_draft_target_is_discoverable_and_staged_for_browser_confirmation(): void
    {
        $this->approved('pair-top-navigation', 'session-top-navigation');
        LocalThemeServer::tool(LocalThemeTokenOperation::class, ['pairing_id' => 'pair-top-navigation', 'action' => 'discover'])
            ->assertStructuredContent(fn ($json) => $json->where('kind', 'export')->where('status', 'pending')->has('operation_id')->etc());
        LocalThemeServer::tool(LocalThemeTokenOperation::class, [
            'pairing_id' => 'pair-top-navigation', 'action' => 'set',
            'target' => ['kind' => 'panel-branding', 'setting' => 'topNavigation'], 'value' => true,
        ])->assertStructuredContent(fn ($json) => $json->where('kind', 'import')->where('status', 'pending')->etc());
        $payloads = array_map(fn (string $key): ?string => app(RelayStore::class)->read('payload-'.substr($key, strlen('operation-'))), app(RelayStore::class)->keys('operation-'));
        self::assertContains('{"schemaVersion":1,"kind":"theme-discovery"}', $payloads);
    }

    public function test_untrusted_target_is_staged_only_for_browser_registry_validation(): void
    {
        $this->approved('pair-actionable-validation', 'session-actionable-validation');

        LocalThemeServer::tool(LocalThemeTokenOperation::class, [
            'pairing_id' => 'pair-actionable-validation',
            'action' => 'set',
            'target' => ['kind' => 'palette', 'name' => 'primary'],
            'value' => '#123456',
        ])->assertStructuredContent(fn ($json) => $json->where('kind', 'import')->where('status', 'pending')->etc());

        self::assertCount(1, app(RelayStore::class)->keys('operation-'));
    }

    public function test_malformed_read_target_is_not_treated_as_an_export_request(): void
    {
        $this->approved('pair-malformed-read', 'session-malformed-read');

        LocalThemeServer::tool(LocalThemeTokenOperation::class, [
            'pairing_id' => 'pair-malformed-read',
            'action' => 'read',
            'target' => ['kind' => 'palette', 'name' => 'primary'],
            'mode' => 'dark',
            'theme_id' => 'theme-1',
        ])->assertStructuredContent(fn ($json) => $json->where('kind', 'export')->where('status', 'pending')->etc());

        self::assertCount(1, app(RelayStore::class)->keys('operation-'));
    }

    public function test_valid_read_target_is_staged_for_the_browser_registry(): void
    {
        $this->approved('pair-valid-read', 'session-valid-read');

        LocalThemeServer::tool(LocalThemeTokenOperation::class, [
            'pairing_id' => 'pair-valid-read',
            'action' => 'read',
            'target' => ['kind' => 'palette-base', 'name' => 'primary'],
            'mode' => 'dark',
            'theme_id' => 'theme-1',
        ])->assertStructuredContent(fn ($json) => $json->where('kind', 'export')->where('status', 'pending')->where('target.kind', 'palette-base')->etc());
    }

    private function approved(string $id, string $session): void
    {
        $this->approveBrowserPair($id, $session);
        LocalThemeServer::tool(LocalThemePair::class, ['pairing_id' => $id])
            ->assertStructuredContent(['pairing_id' => $id, 'status' => 'approved', 'expires_at' => $this->pairExpiry($id)]);
    }

    private function operationId(): string
    {
        $keys = app(RelayStore::class)->keys('operation-');

        return substr($keys[count($keys) - 1], strlen('operation-'));
    }
}
