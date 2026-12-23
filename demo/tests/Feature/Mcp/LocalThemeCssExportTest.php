<?php

declare(strict_types=1);

namespace Tests\Feature\Mcp;

use App\Mcp\Servers\LocalThemeServer;
use App\Mcp\ThemeRelay\RelayStore;
use App\Mcp\Tools\LocalThemeExport;
use PHPUnit\Framework\Attributes\DataProvider;

final class LocalThemeCssExportTest extends LocalThemeRelayBrowserTestCase
{
    #[DataProvider('cssOptions')]
    public function test_css_export_publishes_a_bounded_read_query_without_applying_a_theme(string $syntax, string $strategy): void
    {
        $this->createBrowserPair('css-export-pair');
        LocalThemeServer::tool(LocalThemeExport::class, ['pairing_id' => 'css-export-pair', 'theme_id' => 'theme-1', 'format' => $syntax, 'strategy' => $strategy])
            ->assertStructuredContent(fn ($json) => $json->where('kind', 'export')->where('status', 'pending')->has('operation_id')->etc());
        $store = app(RelayStore::class);
        $id = substr($store->keys('operation-')[0], strlen('operation-'));
        $response = $this->relay()->get('/local-theme/relay/operations/'.$id.'/payload')->assertOk();
        $payload = $response->json('payload');
        self::assertIsString($payload);
        self::assertSame(['schemaVersion' => 1, 'kind' => 'theme-css-export', 'syntax' => $syntax, 'strategy' => $strategy], json_decode($payload, true));
        self::assertSame('filament-theme-intent.json', $response->json('filename'));
        self::assertSame(hash('sha256', $payload), $response->json('digest'));
        $operation = json_decode((string) $store->read('operation-'.$id), true);
        self::assertSame('pending', $operation['status']);
        self::assertSame('theme-1', $operation['themeId']);
        self::assertNull($operation['result']);
        self::assertArrayNotHasKey('recordId', $operation);
    }

    public function test_omitting_format_preserves_the_original_canonical_export_operation(): void
    {
        $this->createBrowserPair('json-export-pair');
        LocalThemeServer::tool(LocalThemeExport::class, ['pairing_id' => 'json-export-pair', 'theme_id' => 'theme-1'])
            ->assertStructuredContent(fn ($json) => $json->where('kind', 'export')->where('status', 'pending')->etc());
        $store = app(RelayStore::class);
        $id = substr($store->keys('operation-')[0], strlen('operation-'));
        self::assertNull($store->read('payload-'.$id));
        self::assertSame(hash('sha256', 'export:json-export-pair:theme-1'), json_decode((string) $store->read('operation-'.$id), true)['digest']);
    }

    public function test_json_strategy_is_rejected_without_creating_an_operation(): void
    {
        $this->createBrowserPair('invalid-export-pair');
        LocalThemeServer::tool(LocalThemeExport::class, ['pairing_id' => 'invalid-export-pair', 'theme_id' => 'theme-1', 'format' => 'json', 'strategy' => 'fully-explicit'])
            ->assertStructuredContent(fn ($json) => $json->where('error', 'invalid_export_options')->etc());
        self::assertSame([], app(RelayStore::class)->keys('operation-'));
    }

    public function test_css_export_still_requires_browser_approved_pairing(): void
    {
        LocalThemeServer::tool(LocalThemeExport::class, ['pairing_id' => 'not-paired', 'theme_id' => 'theme-1', 'format' => 'tailwind', 'strategy' => 'minimal'])
            ->assertStructuredContent(['error' => 'pairing_required']);
        self::assertSame([], app(RelayStore::class)->keys('operation-'));
    }

    public static function cssOptions(): iterable
    {
        foreach (['vanilla', 'tailwind'] as $syntax) {
            foreach (['minimal', 'fully-explicit'] as $strategy) {
                yield $syntax.'-'.$strategy => [$syntax, $strategy];
            }
        }
    }
}
