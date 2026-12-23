<?php

namespace Tests\Feature\Sharing;

use App\Http\Controllers\ThemeShareController;
use App\Models\Share;
use App\Support\Sharing\SharePayloadValidator;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use stdClass;
use Tests\TestCase;

class ThemeShareTest extends TestCase
{
    private string $shares;

    private string $database;

    protected function setUp(): void
    {
        parent::setUp();

        $this->shares = tempnam(sys_get_temp_dir(), 'shares-');
        $this->database = tempnam(sys_get_temp_dir(), 'demo-db-');
        Config::set('maintenance.shares_database', $this->shares);
        Config::set('database.connections.shares', ['driver' => 'sqlite', 'database' => $this->shares]);
    }

    protected function tearDown(): void
    {
        DB::purge('shares');
        @unlink($this->shares);
        @unlink($this->database);

        parent::tearDown();
    }

    public function test_share_round_trips_the_canonical_theme_and_metadata(): void
    {
        $theme = $this->canonicalTheme();
        $theme['customCss'] = '.fi-btn { color: rebeccapurple; }';

        $created = $this->postJson('/api/shares', ['theme' => $theme]);

        $created->assertCreated()
            ->assertJsonPath('publicId', fn (mixed $id): bool => is_string($id) && preg_match('/^[a-f0-9]{32}$/', $id) === 1)
            ->assertJsonPath('path', fn (mixed $path): bool => is_string($path) && preg_match('/^\/theme\/[a-f0-9]{32}$/', $path) === 1)
            ->assertJsonPath('expiresAt', fn (mixed $expiresAt): bool => is_string($expiresAt));

        $publicId = $created->json('publicId');

        $response = $this->getJson('/api/shares/'.$publicId)
            ->assertOk()
            ->assertJsonPath('publicId', $publicId);
        $decoded = json_decode((string) $response->getContent(), false, 512, JSON_THROW_ON_ERROR);

        $expected = json_decode(json_encode($theme, JSON_THROW_ON_ERROR), false, 512, JSON_THROW_ON_ERROR);
        $this->assertEquals($expected, $decoded->theme);
    }

    public function test_share_preserves_empty_json_objects_when_round_tripping(): void
    {
        $theme = $this->canonicalTheme();
        $theme['icons'] = ['pack' => 'default', 'overrides' => new stdClass];
        $theme['modeLinks'] = new stdClass;

        $created = $this->postJson('/api/shares', ['theme' => $theme])->assertCreated();
        $response = $this->getJson('/api/shares/'.$created->json('publicId'))->assertOk();
        $decoded = json_decode((string) $response->getContent(), false, 512, JSON_THROW_ON_ERROR);

        $this->assertInstanceOf(stdClass::class, $decoded->theme->icons->overrides);
        $this->assertInstanceOf(stdClass::class, $decoded->theme->modeLinks);
    }

    public function test_share_creates_a_missing_persistent_database_on_first_request(): void
    {
        $directory = sys_get_temp_dir().'/ftb-shares-'.bin2hex(random_bytes(6));
        $database = $directory.'/shares.sqlite';
        Config::set('maintenance.shares_database', $database);

        try {
            $this->postJson('/api/shares', ['theme' => $this->canonicalTheme()])->assertCreated();
            $this->assertFileExists($database);
        } finally {
            DB::purge('shares');
            @unlink($database);
            @rmdir($directory);
        }
    }

    public function test_share_store_adds_a_missing_theme_column_to_legacy_table(): void
    {
        DB::connection('shares')->statement(
            'CREATE TABLE "shares" ("id" integer primary key autoincrement not null, '
            .'"public_id" varchar not null, "expires_at" datetime not null)',
        );

        $this->postJson('/api/shares', ['theme' => $this->canonicalTheme()])->assertCreated();
    }

    public function test_share_ids_are_random_and_not_sequential(): void
    {
        $first = $this->postJson('/api/shares', ['theme' => $this->canonicalTheme()])->assertCreated()->json('publicId');
        $second = $this->postJson('/api/shares', ['theme' => $this->canonicalTheme()])->assertCreated()->json('publicId');

        $this->assertNotSame($first, $second);
        $this->assertMatchesRegularExpression('/^[a-f0-9]{32}$/', $first);
    }

    public function test_share_rejects_oversized_content_length_before_parsing_or_storing(): void
    {
        $response = $this->call('POST', '/api/shares', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT' => 'application/json',
            'CONTENT_LENGTH' => (string) (ThemeShareController::MAX_REQUEST_BODY_BYTES + 1),
        ], '{}');

        $response->assertStatus(413)->assertJsonPath('error', 'payload_too_large');
        $this->assertFalse(DB::connection('shares')->getSchemaBuilder()->hasTable('shares'));
    }

    public function test_share_rejects_oversized_actual_body_before_parsing_or_storing(): void
    {
        $body = '{"theme":'.str_repeat('x', ThemeShareController::MAX_REQUEST_BODY_BYTES).'}';

        $response = $this->call('POST', '/api/shares', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT' => 'application/json',
            'CONTENT_LENGTH' => (string) strlen($body),
        ], $body);

        $response->assertStatus(413)->assertJsonPath('error', 'payload_too_large');
        $this->assertStringNotContainsString('xxxxxxxx', (string) $response->getContent());
        $this->assertFalse(DB::connection('shares')->getSchemaBuilder()->hasTable('shares'));
    }

    public function test_share_accepts_exactly_the_encoded_size_limit_and_rejects_one_byte_more(): void
    {
        $accepted = $this->themeOfEncodedSize(SharePayloadValidator::MAX_ENCODED_BYTES);
        $this->postJson('/api/shares', ['theme' => $accepted])->assertCreated();

        $rejected = $this->themeOfEncodedSize(SharePayloadValidator::MAX_ENCODED_BYTES + 1);
        $this->postJson('/api/shares', ['theme' => $rejected])
            ->assertStatus(422)
            ->assertJsonPath('error', 'invalid_theme');
    }

    public function test_share_rejects_non_canonical_shapes_without_echoing_the_payload(): void
    {
        $missing = $this->canonicalTheme();
        unset($missing['locks']);
        $this->postJson('/api/shares', ['theme' => $missing])
            ->assertStatus(422)
            ->assertJsonPath('error', 'invalid_theme')
            ->assertJsonMissingPath('theme');

        $extra = $this->canonicalTheme();
        $extra['unexpected'] = 'secret-marker';
        $response = $this->postJson('/api/shares', ['theme' => $extra])
            ->assertStatus(422)
            ->assertJsonPath('error', 'invalid_theme');

        $this->assertStringNotContainsString('secret-marker', (string) $response->getContent());

        $wrongVersion = $this->canonicalTheme();
        $wrongVersion['schemaVersion'] = 9;
        $this->postJson('/api/shares', ['theme' => $wrongVersion])
            ->assertStatus(422)
            ->assertJsonPath('error', 'invalid_theme');
    }

    public function test_share_rejects_malformed_nested_foundations(): void
    {
        $cases = [
            'missing surface mode' => static function (array &$theme): void {
                unset($theme['foundations']['surfaces']['page']['dark']);
            },
            'invalid palette seed' => static function (array &$theme): void {
                $theme['foundations']['palettes']['primary']['base'] = 'red';
            },
            'missing palette shade' => static function (array &$theme): void {
                unset($theme['foundations']['palettes']['primary']['shades'][500]);
            },
            'unknown spacing key' => static function (array &$theme): void {
                $theme['foundations']['spacing']['extra'] = 1;
            },
            'invalid density' => static function (array &$theme): void {
                $theme['foundations']['density'] = 'dense';
            },
            'invalid border width' => static function (array &$theme): void {
                $theme['foundations']['borderWidth'] = 9;
            },
            'unsafe typography family' => static function (array &$theme): void {
                $theme['foundations']['typography']['body']['family'] = 'url(https://example.test/x.css)';
            },
            'unknown explicit path' => static function (array &$theme): void {
                $theme['foundations']['explicitPaths'] = ['surfaces.page'];
            },
            'reserved user color token' => static function (array &$theme): void {
                $theme['foundations']['userTokens']['colors'] = ['primary' => ['light' => '#123456']];
            },
            'incomplete user palette' => static function (array &$theme): void {
                $theme['foundations']['userTokens']['palettes'] = ['brand' => ['base' => ['light' => '#123456'], 'shades' => [50 => ['light' => '#123456']]]];
            },
            'unknown user color reference' => static function (array &$theme): void {
                $theme['foundations']['surfaces']['page']['light'] = 'user.color.missing';
            },
        ];

        foreach ($cases as $label => $mutate) {
            $theme = $this->canonicalTheme();
            $mutate($theme);
            $this->assertShareRejected($theme, (string) $label);
        }
    }

    public function test_share_rejects_malformed_list_entries_and_selector_maps(): void
    {
        $cases = [
            'override without value' => static function (array &$theme): void {
                $theme['overrides'] = [['targetId' => 'form.control.text', 'controlId' => 'color', 'scope' => 'global']];
            },
            'override invalid scope' => static function (array &$theme): void {
                $theme['overrides'] = [['targetId' => 'form.control.text', 'controlId' => 'color', 'scope' => 'target', 'value' => '#123456']];
            },
            'override extra key' => static function (array &$theme): void {
                $theme['overrides'] = [['targetId' => 'form.control.text', 'controlId' => 'color', 'scope' => 'global', 'value' => '#123456', 'extra' => true]];
            },
            'duplicate override identity' => static function (array &$theme): void {
                $override = ['targetId' => 'form.control.text', 'controlId' => 'color', 'scope' => 'global', 'value' => '#123456'];
                $theme['overrides'] = [$override, $override];
            },
            'raw override invalid selector' => static function (array &$theme): void {
                $theme['rawOverrides'] = [['selector' => 'body', 'properties' => ['color' => '#123456']]];
            },
            'raw override unknown property' => static function (array &$theme): void {
                $theme['rawOverrides'] = [['selector' => '.fi-btn', 'properties' => ['position' => 'fixed']]];
            },
            'raw override unsafe value' => static function (array &$theme): void {
                $theme['rawOverrides'] = [['selector' => '.fi-btn', 'properties' => ['color' => 'url(https://example.test/x.png)']]];
            },
            'raw override empty properties' => static function (array &$theme): void {
                $theme['rawOverrides'] = [['selector' => '.fi-btn', 'properties' => new stdClass, 'darkProperties' => new stdClass]];
            },
            'duplicate raw selector' => static function (array &$theme): void {
                $theme['rawOverrides'] = [
                    ['selector' => '.fi-btn', 'properties' => ['color' => '#123456']],
                    ['selector' => '.fi-btn', 'properties' => ['color' => '#654321']],
                ];
            },
            'raw element id missing assignment' => static function (array &$theme): void {
                $theme['rawOverrides'] = [['selector' => '#custom-id', 'properties' => ['color' => '#123456']]];
            },
            'padding empty edges' => static function (array &$theme): void {
                $theme['padding'] = [['scope' => 'global', 'edges' => new stdClass]];
            },
            'padding invalid edge' => static function (array &$theme): void {
                $theme['padding'] = [['scope' => 'global', 'edges' => ['center' => '4px']]];
            },
            'padding invalid value' => static function (array &$theme): void {
                $theme['padding'] = [['scope' => 'global', 'edges' => ['top' => '1.5q']]];
            },
            'padding unknown target' => static function (array &$theme): void {
                $theme['padding'] = [['scope' => 'component', 'targetId' => 'unknown.target', 'edges' => ['top' => '4px']]];
            },
            'padding duplicate context' => static function (array &$theme): void {
                $theme['padding'] = [
                    ['scope' => 'global', 'edges' => ['top' => '4px']],
                    ['scope' => 'global', 'edges' => ['bottom' => '8px']],
                ];
            },
            'border edge invalid value' => static function (array &$theme): void {
                $theme['borderEdges'] = [['targetId' => 'table.header', 'controlId' => 'border', 'edge' => 'top', 'property' => 'width', 'scope' => 'global', 'value' => -1]];
            },
            'border edge unsupported target' => static function (array &$theme): void {
                $theme['borderEdges'] = [['targetId' => 'unknown.target', 'controlId' => 'border', 'edge' => 'top', 'property' => 'width', 'scope' => 'global', 'value' => 1]];
            },
            'duplicate border edge identity' => static function (array &$theme): void {
                $edge = ['targetId' => 'table.header', 'controlId' => 'border', 'edge' => 'top', 'property' => 'width', 'scope' => 'global', 'value' => 1];
                $theme['borderEdges'] = [$edge, $edge];
            },
            'unique element duplicate id' => static function (array &$theme): void {
                $assignment = ['id' => 'custom-id', 'sourceSelector' => '.fi-btn', 'matchIndex' => 0];
                $theme['uniqueElementIds'] = [$assignment, $assignment];
            },
            'unique element reserved id' => static function (array &$theme): void {
                $theme['uniqueElementIds'] = [['id' => 'ftb-managed-theme', 'sourceSelector' => '.fi-btn', 'matchIndex' => 0]];
            },
            'unique element match index out of range' => static function (array &$theme): void {
                $theme['uniqueElementIds'] = [['id' => 'custom-id', 'sourceSelector' => '.fi-btn', 'matchIndex' => 1000]];
            },
            'mode link unlinked metadata' => static function (array &$theme): void {
                $theme['modeLinks'] = ['foundation.surfaces.page' => ['identity' => 'foundation.surfaces.page', 'value' => '#123456', 'linked' => false]];
            },
            'mode link invalid target shape' => static function (array &$theme): void {
                $theme['modeLinks'] = ['target:{"kind":"raw","property":"color","selector":"body"}' => [
                    'identity' => 'target:{"kind":"raw","property":"color","selector":"body"}',
                    'value' => '#123456',
                    'linked' => true,
                    'target' => ['kind' => 'raw', 'selector' => 'body', 'property' => 'color'],
                ]];
            },
            'mode link unknown user color' => static function (array &$theme): void {
                $theme['modeLinks'] = ['user.color.missing' => ['identity' => 'user.color.missing', 'value' => '#123456', 'linked' => true]];
            },
        ];

        foreach ($cases as $label => $mutate) {
            $theme = $this->canonicalTheme();
            $mutate($theme);
            $this->assertShareRejected($theme, (string) $label);
        }
    }

    public function test_share_rejects_malformed_icons_branding_and_locks(): void
    {
        $cases = [
            'icons invalid pack' => static function (array &$theme): void {
                $theme['icons']['pack'] = 'unknown';
            },
            'icons unknown override key' => static function (array &$theme): void {
                $theme['icons']['overrides'] = ['unknown' => 'heroicon-o-star'];
            },
            'icons invalid override icon' => static function (array &$theme): void {
                $theme['icons']['overrides'] = ['products' => 'svg-inline'];
            },
            'icons missing overrides' => static function (array &$theme): void {
                unset($theme['icons']['overrides']);
            },
            'branding missing topbar' => static function (array &$theme): void {
                unset($theme['branding']['topbar']);
            },
            'branding unsafe app name' => static function (array &$theme): void {
                $theme['branding']['appName'] = '<script>';
            },
            'branding invalid logo asset' => static function (array &$theme): void {
                $theme['branding']['lightLogo'] = '../logo.png';
            },
            'branding invalid logo height' => static function (array &$theme): void {
                $theme['branding']['logoHeight'] = 'auto';
            },
            'branding invalid typography' => static function (array &$theme): void {
                $theme['branding']['brandTypography']['kind'] = 'custom';
            },
            'branding invalid content width' => static function (array &$theme): void {
                $theme['branding']['contentWidth'] = 'huge';
            },
            'branding invalid sidebar mode' => static function (array &$theme): void {
                $theme['branding']['sidebar'] = 'floating';
            },
            'branding duplicate explicit settings' => static function (array &$theme): void {
                $theme['branding']['explicitSettings'] = ['appName', 'appName'];
            },
            'locks invalid version' => static function (array &$theme): void {
                $theme['locks']['version'] = 2;
            },
            'locks entry not object' => static function (array &$theme): void {
                $theme['locks']['entries'] = ['invalid'];
            },
            'locks invalid mode' => static function (array &$theme): void {
                $theme['locks']['entries'] = [[
                    'identity' => 'foundation.density:shared', 'mode' => 'invalid', 'value' => 'compact', 'valueType' => 'string',
                    'compatibility' => 'filament-5.9', 'source' => ['kind' => 'native', 'path' => 'density'],
                    'integrity' => ['algorithm' => 'SHA-256', 'digest' => str_repeat('0', 64)],
                ]];
            },
            'locks invalid value for type' => static function (array &$theme): void {
                $theme['locks']['entries'] = [[
                    'identity' => 'foundation.density:shared', 'mode' => 'shared', 'value' => 12, 'valueType' => 'color',
                    'compatibility' => 'filament-5.9', 'source' => ['kind' => 'native', 'path' => 'density'],
                    'integrity' => ['algorithm' => 'SHA-256', 'digest' => str_repeat('0', 64)],
                ]];
            },
            'locks unsafe source path' => static function (array &$theme): void {
                $theme['locks']['entries'] = [[
                    'identity' => 'foundation.density:shared', 'mode' => 'shared', 'value' => 'compact', 'valueType' => 'string',
                    'compatibility' => 'filament-5.9', 'source' => ['kind' => 'native', 'path' => '../unsafe'],
                    'integrity' => ['algorithm' => 'SHA-256', 'digest' => str_repeat('0', 64)],
                ]];
            },
            'locks missing integrity' => static function (array &$theme): void {
                $theme['locks']['entries'] = [[
                    'identity' => 'foundation.density:shared', 'mode' => 'shared', 'value' => 'compact', 'valueType' => 'string',
                    'compatibility' => 'filament-5.9', 'source' => ['kind' => 'native', 'path' => 'density'],
                ]];
            },
            'locks invalid digest' => static function (array &$theme): void {
                $theme['locks']['entries'] = [[
                    'identity' => 'foundation.density:shared', 'mode' => 'shared', 'value' => 'compact', 'valueType' => 'string',
                    'compatibility' => 'filament-5.9', 'source' => ['kind' => 'native', 'path' => 'density'],
                    'integrity' => ['algorithm' => 'SHA-256', 'digest' => 'not-a-digest'],
                ]];
            },
        ];

        foreach ($cases as $label => $mutate) {
            $theme = $this->canonicalTheme();
            $mutate($theme);
            $this->assertShareRejected($theme, (string) $label);
        }
    }

    public function test_share_rejects_unsafe_custom_css_but_allows_comments(): void
    {
        foreach ([
            '@import "https://example.test/x.css";',
            '.fi-btn { background: url(https://example.test/x.png); }',
            '.fi-btn { width: expression(alert(1)); }',
            '.fi-btn { behavior: url(x.htc); }',
            '.fi-btn { color: red; } /* <script> */',
            '.fi-btn { color: red; } \\',
        ] as $css) {
            $theme = $this->canonicalTheme();
            $theme['customCss'] = $css;
            $this->postJson('/api/shares', ['theme' => $theme])
                ->assertStatus(422)
                ->assertJsonPath('error', 'invalid_theme');
        }

        $theme = $this->canonicalTheme();
        $theme['customCss'] = "/* safe comment */\n.fi-btn { color: red; }";
        $this->postJson('/api/shares', ['theme' => $theme])->assertCreated();
    }

    public function test_share_rejects_oversized_custom_css(): void
    {
        $theme = $this->canonicalTheme();
        $theme['customCss'] = str_repeat('a', SharePayloadValidator::MAX_CUSTOM_CSS_BYTES + 1);

        $this->postJson('/api/shares', ['theme' => $theme])
            ->assertStatus(422)
            ->assertJsonPath('error', 'invalid_theme');
    }

    public function test_missing_expired_and_malformed_share_requests_fail_safely(): void
    {
        $this->getJson('/api/shares/'.str_repeat('a', 32))
            ->assertNotFound()
            ->assertJsonPath('error', 'not_found');

        $this->getJson('/api/shares/not-a-share-id')
            ->assertNotFound();

        $id = $this->postJson('/api/shares', ['theme' => $this->canonicalTheme()])->json('publicId');
        Share::on('shares')->where('public_id', $id)->update(['expires_at' => now()->subMinute()]);

        $this->getJson('/api/shares/'.$id)
            ->assertStatus(410)
            ->assertJsonPath('error', 'expired')
            ->assertJsonMissingPath('theme');
    }

    public function test_cleanup_removes_only_expired_shares(): void
    {
        $live = $this->postJson('/api/shares', ['theme' => $this->canonicalTheme()])->json('publicId');
        $expired = $this->postJson('/api/shares', ['theme' => $this->canonicalTheme()])->json('publicId');
        Share::on('shares')->where('public_id', $expired)->update(['expires_at' => now()->subMinute()]);

        $this->artisan('shares:cleanup-expired')
            ->expectsOutputToContain('Expired share cleanup removed 1 record(s).')
            ->assertExitCode(0);

        $this->assertSame(1, Share::on('shares')->where('public_id', $live)->count());
        $this->assertSame(0, Share::on('shares')->where('public_id', $expired)->count());
    }

    public function test_demo_reset_does_not_remove_persistent_shares(): void
    {
        $snapshot = base_path('database/demo-snapshot.sqlite');
        copy($snapshot, $this->database);
        Config::set('database.connections.sqlite.database', $this->database);
        Config::set('database.default', 'sqlite');
        Config::set('maintenance.demo_snapshot_path', $snapshot);

        $id = $this->postJson('/api/shares', ['theme' => $this->canonicalTheme()])->json('publicId');

        $this->artisan('demo:reset')->assertExitCode(0);

        $this->getJson('/api/shares/'.$id)
            ->assertOk()
            ->assertJsonPath('publicId', $id);

        $this->assertFileExists($this->shares);
    }

    /** @param array<string, mixed> $theme */
    private function assertShareRejected(array $theme, string $label): void
    {
        $this->postJson('/api/shares', ['theme' => $theme])
            ->assertStatus(422)
            ->assertJsonPath('error', 'invalid_theme')
            ->assertJsonMissingPath('theme');

        $this->assertFalse(
            DB::connection('shares')->getSchemaBuilder()->hasTable('shares'),
            'Rejected payload reached storage: '.$label,
        );
    }

    /** @return array<string, mixed> */
    private function canonicalTheme(): array
    {
        return [
            'schemaVersion' => 11,
            'colors' => ['primary' => '#6366f1'],
            'foundations' => [
                'palettes' => [
                    'primary' => $this->canonicalPalette('#6366f1'),
                    'success' => $this->canonicalPalette('#22c55e'),
                    'warning' => $this->canonicalPalette('#f59e0b'),
                    'danger' => $this->canonicalPalette('#ef4444'),
                    'info' => $this->canonicalPalette('#3b82f6'),
                    'gray' => $this->canonicalPalette('#6b7280'),
                ],
                'surfaces' => [
                    'page' => ['light' => 'var(--gray-50)', 'dark' => 'var(--gray-900)'],
                    'sidebar' => ['light' => '#ffffff', 'dark' => 'var(--gray-800)'],
                    'topbar' => ['light' => '#ffffff', 'dark' => 'var(--gray-800)'],
                    'card' => ['light' => '#ffffff', 'dark' => 'var(--gray-800)'],
                    'elevated' => ['light' => '#ffffff', 'dark' => 'var(--gray-700)'],
                    'input' => ['light' => '#ffffff', 'dark' => 'var(--gray-800)'],
                ],
                'borders' => [
                    'default' => ['light' => 'var(--gray-200)', 'dark' => 'var(--gray-700)'],
                    'strong' => ['light' => 'var(--gray-300)', 'dark' => 'var(--gray-600)'],
                ],
                'text' => [
                    'primary' => ['light' => 'var(--gray-950)', 'dark' => 'var(--gray-50)'],
                    'muted' => ['light' => 'var(--gray-500)', 'dark' => 'var(--gray-400)'],
                    'disabled' => ['light' => 'var(--gray-400)', 'dark' => 'var(--gray-500)'],
                ],
                'typography' => [
                    'body' => ['kind' => 'system', 'name' => 'System', 'family' => 'ui-sans-serif, system-ui, sans-serif'],
                    'heading' => ['kind' => 'system', 'name' => 'System', 'family' => 'ui-sans-serif, system-ui, sans-serif'],
                    'mono' => ['kind' => 'system', 'name' => 'System Mono', 'family' => 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'],
                ],
                'spacing' => ['0' => 0, 'px' => 1, '0.5' => 2, '1' => 4, '1.5' => 6, '2' => 8, '3' => 12, '4' => 16, '6' => 24, '8' => 32],
                'density' => 'default',
                'radius' => 'md',
                'borderWidth' => 1,
                'shadow' => 'sm',
                'explicitPaths' => [],
                'provenanceVersion' => 1,
                'userTokens' => [
                    'palettes' => new stdClass,
                    'colors' => new stdClass,
                ],
            ],
            'overrides' => [],
            'rawOverrides' => [],
            'customCss' => '',
            'icons' => ['pack' => 'default', 'overrides' => new stdClass],
            'branding' => [
                'appName' => 'Filament Theme Builder',
                'lightLogo' => null,
                'darkLogo' => null,
                'favicon' => null,
                'logoHeight' => '2.5rem',
                'brandTypography' => ['kind' => 'system', 'name' => 'System', 'family' => 'ui-sans-serif, system-ui, sans-serif'],
                'contentWidth' => '7xl',
                'sidebar' => 'collapsible',
                'topNavigation' => null,
                'topbar' => null,
                'explicitSettings' => [],
            ],
            'padding' => [],
            'modeLinks' => new stdClass,
            'borderEdges' => [],
            'uniqueElementIds' => [],
            'locks' => ['version' => 1, 'entries' => []],
            'charts' => new stdClass,
        ];
    }

    /** @return array<string, mixed> */
    private function canonicalPalette(string $base): array
    {
        $shades = [];
        foreach ([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as $shade) {
            $shades[$shade] = $base;
        }

        return ['base' => $base, 'shades' => $shades, 'overrides' => new stdClass];
    }

    /** @return array<string, mixed> */
    private function themeOfEncodedSize(int $bytes): array
    {
        $theme = $this->canonicalTheme();
        $theme['rawOverrides'] = [];
        $index = 0;

        while (SharePayloadValidator::encodedLength($theme) < $bytes - 300) {
            $index++;
            $theme['rawOverrides'][] = [
                'selector' => '.fi-share-'.$index,
                'properties' => ['font-family' => str_repeat('A', 63)],
            ];
        }

        $current = SharePayloadValidator::encodedLength($theme);
        if ($current < $bytes) {
            $trial = $theme;
            $trial['rawOverrides'][] = ['selector' => '.fi-final', 'properties' => ['font-family' => 'A']];
            $extra = $bytes - $current - (SharePayloadValidator::encodedLength($trial) - $current);
            $this->assertGreaterThanOrEqual(0, $extra);
            $theme['rawOverrides'][] = [
                'selector' => '.fi-final'.str_repeat('a', $extra),
                'properties' => ['font-family' => 'A'],
            ];
        }

        $this->assertSame($bytes, SharePayloadValidator::encodedLength($theme));

        return $theme;
    }

    public function test_share_round_trips_schema_11_chart_renderer_configuration_and_rejects_malformed_charts(): void
    {
        $theme = $this->canonicalTheme();
        $theme['charts'] = [
            'appearance-line' => [
                'type' => 'bar',
                'series' => (object) [
                    '0' => [
                        'label' => 'Native series',
                        'light' => ['background' => '#112233', 'pointBackground' => 'rgba(17, 34, 51, 0.5)'],
                        'dark' => ['background' => '#445566'],
                    ],
                ],
            ],
        ];

        $created = $this->postJson('/api/shares', ['theme' => $theme])->assertCreated();
        $response = $this->getJson('/api/shares/'.$created->json('publicId'))->assertOk();
        $decoded = json_decode((string) $response->getContent(), false, 512, JSON_THROW_ON_ERROR);
        $expected = json_decode(json_encode($theme, JSON_THROW_ON_ERROR), false, 512, JSON_THROW_ON_ERROR);
        $this->assertEquals($expected, $decoded->theme);

        $invalidCharts = [
            'unknown type' => ['appearance-line' => ['type' => 'area']],
            'invalid color' => ['appearance-line' => ['series' => ['0' => ['light' => ['background' => 'red']]]]],
            'unknown field' => ['appearance-line' => ['series' => ['0' => ['light' => ['unknown' => '#112233']]]]],
            'invalid key' => ['Bad Key' => ['type' => 'line']],
            'invalid index' => ['appearance-line' => ['series' => ['01' => ['light' => ['background' => '#112233']]]]],
            'empty config' => ['appearance-line' => new stdClass],
        ];
        foreach ($invalidCharts as $label => $charts) {
            $candidate = $this->canonicalTheme();
            $candidate['charts'] = $charts;
            $this->postJson('/api/shares', ['theme' => $candidate])->assertStatus(422)->assertJsonPath('error', 'invalid_theme');
        }

        $missing = $this->canonicalTheme();
        unset($missing['charts']);
        $this->postJson('/api/shares', ['theme' => $missing])->assertStatus(422)->assertJsonPath('error', 'invalid_theme');

        $legacy = $this->canonicalTheme();
        $legacy['schemaVersion'] = 10;
        unset($legacy['charts']);
        $this->postJson('/api/shares', ['theme' => $legacy])->assertCreated();
    }
}
