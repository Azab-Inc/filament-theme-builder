<?php

declare(strict_types=1);

namespace Tests\Feature\Mcp;

use App\Mcp\Servers\LocalThemeServer;
use App\Mcp\ThemeRelay\RelayLimits;
use App\Mcp\Tools\LocalThemePair;
use App\Mcp\Tools\LocalThemeTokenOperation;
use Illuminate\Testing\Fluent\AssertableJson;
use Laravel\Mcp\Server\Transport\FakeTransporter;

final class LocalThemeToolSchemaTest extends LocalThemeToolTestCase
{
    public function test_server_registers_local_theme_lock_tools(): void
    {
        $server = app()->make(LocalThemeServer::class, ['transport' => new FakeTransporter]);
        $tools = collect($server->createContext()->tools())->map(fn ($tool) => $tool->name())->sort()->values()->all();

        self::assertSame(['local_padding_discover', 'local_padding_preview', 'local_padding_read', 'local_padding_reset',
            'local_padding_set', 'local_theme_disconnect', 'local_theme_export', 'local_theme_import_preview',
            'local_theme_import_status', 'local_theme_list', 'local_theme_lock_apply', 'local_theme_lock_inventory',
            'local_theme_lock_preview', 'local_theme_lock_read', 'local_theme_operation_status', 'local_theme_pair',
            'local_theme_token_operation'], $tools);
    }

    public function test_operation_status_is_the_common_async_retrieval_tool(): void
    {
        $tool = app(LocalThemeToolRegistry::class)->tool('local_theme_operation_status');

        self::assertNotNull($tool);
        self::assertSame(['operation_id'], array_keys($tool['inputSchema']['properties']));
        self::assertFalse($tool['inputSchema']['additionalProperties']);
    }

    public function test_full_theme_import_documents_mode_specific_provenance_contract(): void
    {
        $tool = app(LocalThemeToolRegistry::class)->tool('local_theme_import_preview');

        self::assertNotNull($tool);
        self::assertStringContainsString('foundations.explicitPaths', $tool['description']);
        self::assertStringContainsString('surfaces.page.dark', $tool['description']);
        self::assertStringContainsString('palettes.primary.dark.base', $tool['description']);
        self::assertStringContainsString('foundations.explicitPaths', $tool['inputSchema']['properties']['raw_json']['description']);
        self::assertStringContainsString('surfaces.page.dark', $tool['inputSchema']['properties']['raw_json']['description']);
    }

    public function test_tools_reject_unknown_arguments_and_never_expose_authority_inputs(): void
    {
        $server = app()->make(LocalThemeServer::class, ['transport' => new FakeTransporter]);
        $forbidden = ['owner_id', 'process_id', 'session_id', 'confirmed', 'force', 'apply'];

        foreach (collect($server->createContext()->tools()) as $tool) {
            $schema = $tool->toArray()['inputSchema'];
            self::assertFalse($schema['additionalProperties'], $tool->name());
            self::assertSame([], array_intersect($forbidden, array_keys($schema['properties'])), $tool->name());
        }
    }

    public function test_all_tool_schemas_are_exact_and_bounded(): void
    {
        $expected = ['local_theme_pair' => ['pairing_id'], 'local_theme_list' => ['pairing_id'],
            'local_theme_export' => ['pairing_id', 'theme_id', 'format', 'strategy', 'syntax'],
            'local_theme_import_preview' => ['pairing_id', 'raw_json', 'filename', 'proposed_name'],
            'local_theme_import_status' => ['operation_id'], 'local_theme_operation_status' => ['operation_id'],
            'local_theme_disconnect' => ['pairing_id'], 'local_padding_discover' => ['pairing_id'],
            'local_padding_preview' => ['pairing_id', 'context', 'edges', 'reset_edges', 'operation'],
            'local_padding_set' => ['pairing_id', 'context', 'edges', 'reset_edges'],
            'local_padding_reset' => ['pairing_id', 'context', 'edges', 'reset_edges'],
            'local_padding_read' => ['pairing_id', 'target_id', 'context'],
            'local_theme_token_operation' => ['pairing_id', 'action', 'target', 'mode', 'value', 'proposed_name', 'theme_id']];
        $expected += [
            'local_theme_lock_inventory' => ['pairing_id', 'theme_id'],
            'local_theme_lock_read' => ['pairing_id', 'theme_id', 'identities'],
            'local_theme_lock_preview' => ['pairing_id', 'theme_id', 'revision', 'action', 'changes'],
            'local_theme_lock_apply' => ['operation_id'],
        ];
        foreach ($expected as $name => $properties) {
            $tool = app(LocalThemeToolRegistry::class)->tool($name);
            self::assertNotNull($tool, $name);
            self::assertSame($properties, array_keys($tool['inputSchema']['properties']), $name);
            $required = match ($name) {
                'local_theme_token_operation' => ['pairing_id', 'action'],
                'local_theme_export' => ['pairing_id', 'theme_id'],
                'local_padding_preview' => ['pairing_id', 'context', 'operation'],
                'local_padding_set', 'local_padding_reset' => ['pairing_id', 'context'],
                default => $properties,
            };
            if ($name === 'local_theme_lock_inventory') {
                $required = ['pairing_id', 'theme_id'];
            }
            if ($name === 'local_theme_lock_read') {
                $required = ['pairing_id', 'theme_id', 'identities'];
            }
            if ($name === 'local_theme_lock_preview') {
                $required = ['pairing_id', 'theme_id', 'revision', 'action', 'changes'];
            }
            self::assertSame($required, $tool['inputSchema']['required'], $name);
            self::assertFalse($tool['inputSchema']['additionalProperties'], $name);
        }
        $import = app(LocalThemeToolRegistry::class)->tool('local_theme_import_preview')['inputSchema']['properties'];
        self::assertSame(RelayLimits::MAX_THEME_BYTES, $import['raw_json']['maxLength']);
        self::assertSame(['filament-theme.json'], $import['filename']['enum']);
        $status = app(LocalThemeToolRegistry::class)->tool('local_theme_operation_status')['inputSchema']['properties'];
        self::assertSame('^[a-f0-9]{64}$', $status['operation_id']['pattern']);
    }

    public function test_discovery_is_browser_mediated(): void
    {
        $this->approveBrowserPair('density-discovery', 'density-session');
        LocalThemeServer::tool(LocalThemePair::class, ['pairing_id' => 'density-discovery']);
        $response = LocalThemeServer::tool(LocalThemeTokenOperation::class, [
            'pairing_id' => 'density-discovery',
            'action' => 'discover',
        ]);

        $response->assertStructuredContent(fn (AssertableJson $json): AssertableJson => $json
            ->where('kind', 'export')->where('status', 'pending')->has('operation_id')->etc());
    }

    public function test_token_schema_accepts_numeric_geometry_without_accepting_arbitrary_objects(): void
    {
        $tool = app(LocalThemeToolRegistry::class)->tool('local_theme_token_operation');
        self::assertSame(['string', 'boolean', 'number'], array_column($tool['inputSchema']['properties']['value']['anyOf'], 'type'));
    }
}
