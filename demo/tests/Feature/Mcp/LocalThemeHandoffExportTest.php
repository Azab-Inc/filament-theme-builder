<?php

declare(strict_types=1);

namespace Tests\Feature\Mcp;

use App\Mcp\Servers\LocalThemeServer;
use App\Mcp\ThemeRelay\RelayStore;
use App\Mcp\Tools\LocalThemeExport;
use PHPUnit\Framework\Attributes\DataProvider;

final class LocalThemeHandoffExportTest extends LocalThemeRelayBrowserTestCase
{
    /**
     * @param  array<string, mixed>  $extra
     * @param  array<string, mixed>  $expected
     */
    #[DataProvider('handoffOptions')]
    public function test_handoff_export_publishes_a_bounded_read_query_without_applying_a_theme(string $format, array $extra, array $expected): void
    {
        $this->createBrowserPair('handoff-pair');
        LocalThemeServer::tool(LocalThemeExport::class, ['pairing_id' => 'handoff-pair', 'theme_id' => 'theme-1', 'format' => $format] + $extra)
            ->assertStructuredContent(fn ($json) => $json->where('kind', 'export')->where('status', 'pending')->has('operation_id')->etc());
        $store = app(RelayStore::class);
        $id = substr($store->keys('operation-')[0], strlen('operation-'));
        $response = $this->relay()->get('/local-theme/relay/operations/'.$id.'/payload')->assertOk();
        $payload = $response->json('payload');
        self::assertIsString($payload);
        self::assertSame($expected, json_decode($payload, true));
        self::assertSame('filament-theme-intent.json', $response->json('filename'));
        self::assertSame(hash('sha256', $payload), $response->json('digest'));
        $operation = json_decode((string) $store->read('operation-'.$id), true);
        self::assertSame('pending', $operation['status']);
        self::assertSame('theme-1', $operation['themeId']);
        self::assertNull($operation['result']);
        self::assertArrayNotHasKey('recordId', $operation);
    }

    public function test_invalid_handoff_options_are_rejected_without_creating_an_operation(): void
    {
        $this->createBrowserPair('invalid-handoff-pair');
        foreach ([
            ['panel-provider-snippet', ['strategy' => 'minimal']],
            ['panel-provider-example', ['syntax' => 'vanilla']],
            ['json', ['syntax' => 'vanilla']],
        ] as [$format, $extra]) {
            LocalThemeServer::tool(LocalThemeExport::class, ['pairing_id' => 'invalid-handoff-pair', 'theme_id' => 'theme-1', 'format' => $format] + $extra)
                ->assertStructuredContent(fn ($json) => $json->where('error', 'invalid_export_options')->etc());
        }
        self::assertSame([], app(RelayStore::class)->keys('operation-'));
    }

    public function test_handoff_export_still_requires_browser_approved_pairing(): void
    {
        LocalThemeServer::tool(LocalThemeExport::class, ['pairing_id' => 'not-paired', 'theme_id' => 'theme-1', 'format' => 'panel-provider-snippet'])
            ->assertStructuredContent(['error' => 'pairing_required']);
        self::assertSame([], app(RelayStore::class)->keys('operation-'));
    }

    /** @return iterable<string, array{0: string, 1: array<string, mixed>, 2: array<string, mixed>}> */
    public static function handoffOptions(): iterable
    {
        yield 'snippet' => ['panel-provider-snippet', [], ['schemaVersion' => 1, 'kind' => 'theme-handoff-export', 'output' => 'snippet']];
        yield 'complete example' => ['panel-provider-example', [], ['schemaVersion' => 1, 'kind' => 'theme-handoff-export', 'output' => 'complete-example']];
        yield 'guidance defaults' => ['installation-guidance', [], ['schemaVersion' => 1, 'kind' => 'theme-handoff-export', 'output' => 'guidance', 'syntax' => 'vanilla', 'strategy' => 'minimal']];
        yield 'guidance options' => ['installation-guidance', ['syntax' => 'tailwind', 'strategy' => 'fully-explicit'], ['schemaVersion' => 1, 'kind' => 'theme-handoff-export', 'output' => 'guidance', 'syntax' => 'tailwind', 'strategy' => 'fully-explicit']];
    }
}
