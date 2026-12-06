<?php

namespace Tests\Feature\Filament;

use App\Support\Branding\PanelBrandingSettings;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Tests\TestCase;

class PanelBrandingTest extends TestCase
{
    use RefreshDatabase;

    public function test_preview_branding_is_read_from_a_validated_runtime_payload(): void
    {
        $response = $this->get('/demo/admin?ftb_branding='.rawurlencode(base64_encode(json_encode([
            'appName' => 'Acme Admin',
            'lightLogo' => null,
            'darkLogo' => null,
            'favicon' => null,
            'logoHeight' => '3rem',
            'brandTypography' => ['kind' => 'curated', 'name' => 'Roboto', 'family' => 'Roboto', 'provider' => 'google-fonts'],
            'contentWidth' => '5xl',
            'sidebar' => 'fully-collapsible',
        ], JSON_THROW_ON_ERROR))));

        $response->assertOk();
        $this->assertSame('Acme Admin', (string) Filament::getBrandName());
        $this->assertSame('3rem', Filament::getCurrentPanel()->getBrandLogoHeight());
    }

    public function test_same_origin_preview_routes_render_the_requesting_branding(): void
    {
        $response = $this->get('/demo/admin/showcase?ftb_branding='.rawurlencode(base64_encode(json_encode([
            'appName' => 'Navigation Draft',
            'lightLogo' => null,
            'darkLogo' => null,
            'favicon' => null,
            'logoHeight' => '2.5rem',
            'brandTypography' => ['kind' => 'system', 'name' => 'System', 'family' => 'ui-sans-serif, system-ui, sans-serif'],
            'contentWidth' => '7xl',
            'sidebar' => 'collapsible',
        ], JSON_THROW_ON_ERROR))));

        $response->assertOk();
        $this->assertSame('Navigation Draft', (string) Filament::getBrandName());
    }

    public function test_invalid_runtime_branding_falls_back_to_native_defaults(): void
    {
        $response = $this->get('/demo/admin?ftb_branding='.rawurlencode(base64_encode(json_encode([
            'appName' => '<script>alert(1)</script>',
        ], JSON_THROW_ON_ERROR))));

        $response->assertOk();
        $response->assertSee('Filament Theme Builder');
        $response->assertDontSee('<script>alert(1)</script>', false);
    }

    public function test_sequential_requests_do_not_retain_branding_or_top_navigation_values(): void
    {
        $base = [
            'lightLogo' => null, 'darkLogo' => null, 'favicon' => null, 'logoHeight' => '2.5rem',
            'brandTypography' => ['kind' => 'system', 'name' => 'System', 'family' => 'ui-sans-serif, system-ui, sans-serif'],
            'contentWidth' => '7xl', 'sidebar' => 'collapsible',
        ];
        $this->get('/demo/admin?ftb_branding='.rawurlencode(base64_encode(json_encode([...$base, 'appName' => 'Visitor True', 'topNavigation' => true], JSON_THROW_ON_ERROR))))->assertOk();
        $this->assertSame('Visitor True', (string) Filament::getBrandName());
        $this->assertTrue(Filament::getCurrentPanel()->hasTopNavigation());

        $this->get('/demo/admin?ftb_branding='.rawurlencode(base64_encode(json_encode([...$base, 'appName' => 'Visitor False', 'topNavigation' => false], JSON_THROW_ON_ERROR))))->assertOk();
        $this->assertSame('Visitor False', (string) Filament::getBrandName());
        $this->assertFalse(Filament::getCurrentPanel()->hasTopNavigation());

        $this->get('/demo/admin?ftb_branding='.rawurlencode(base64_encode(json_encode([...$base, 'appName' => 'Visitor Inherit', 'topNavigation' => null], JSON_THROW_ON_ERROR))))->assertOk();
        $this->assertSame('Visitor Inherit', (string) Filament::getBrandName());
        $this->assertFalse(Filament::getCurrentPanel()->hasTopNavigation());
        $this->assertNotNull(PanelBrandingSettings::validatedQueryPayload(Request::create('/demo/admin?ftb_branding='.rawurlencode(base64_encode(json_encode([...$base, 'appName' => 'Legacy', 'sidebar' => 'top-navigation'], JSON_THROW_ON_ERROR))))));
    }

    public function test_request_boundary_accepts_boolean_topbar_values_and_rejects_strings(): void
    {
        $base = [
            'appName' => 'Boundary', 'lightLogo' => null, 'darkLogo' => null, 'favicon' => null,
            'logoHeight' => '2.5rem', 'brandTypography' => ['kind' => 'system', 'name' => 'System', 'family' => 'ui-sans-serif, system-ui, sans-serif'],
            'contentWidth' => '7xl', 'sidebar' => 'collapsible', 'topNavigation' => null, 'explicitSettings' => [],
        ];

        foreach ([true, false, null] as $topbar) {
            $values = [...$base, 'topbar' => $topbar];
            $request = Request::create('/demo/admin?ftb_branding='.rawurlencode(base64_encode(json_encode($values, JSON_THROW_ON_ERROR))));
            $this->assertNotNull(PanelBrandingSettings::validatedQueryPayload($request));
            $this->assertSame($topbar, PanelBrandingSettings::fromRequest($request)->topbar());
        }

        $invalid = [...$base, 'topbar' => 'false'];
        $request = Request::create('/demo/admin?ftb_branding='.rawurlencode(base64_encode(json_encode($invalid, JSON_THROW_ON_ERROR))));
        $this->assertNull(PanelBrandingSettings::validatedQueryPayload($request));
    }

    public function test_explicit_null_assets_clear_host_assets_while_inherited_assets_are_preserved(): void
    {
        $asset = str_repeat('a', 64).'/'.str_repeat('b', 40).'.png';
        $host = PanelBrandingSettings::fromArray([
            'appName' => 'Host', 'lightLogo' => $asset, 'darkLogo' => $asset, 'favicon' => $asset,
            'logoHeight' => '2.5rem', 'brandTypography' => ['kind' => 'system', 'name' => 'System', 'family' => 'ui-sans-serif, system-ui, sans-serif'],
            'contentWidth' => '7xl', 'sidebar' => 'collapsible', 'topNavigation' => null, 'explicitSettings' => ['lightLogo', 'darkLogo', 'favicon'],
        ]);
        $inherited = PanelBrandingSettings::fromArray([
            'appName' => 'Draft', 'lightLogo' => null, 'darkLogo' => null, 'favicon' => null,
            'logoHeight' => '2.5rem', 'brandTypography' => ['kind' => 'system', 'name' => 'System', 'family' => 'ui-sans-serif, system-ui, sans-serif'],
            'contentWidth' => '7xl', 'sidebar' => 'collapsible', 'topNavigation' => null, 'explicitSettings' => [],
        ])->withHostDefaults($host);
        $cleared = PanelBrandingSettings::fromArray([
            'appName' => 'Draft', 'lightLogo' => null, 'darkLogo' => null, 'favicon' => null,
            'logoHeight' => '2.5rem', 'brandTypography' => ['kind' => 'system', 'name' => 'System', 'family' => 'ui-sans-serif, system-ui, sans-serif'],
            'contentWidth' => '7xl', 'sidebar' => 'collapsible', 'topNavigation' => null, 'explicitSettings' => ['lightLogo', 'darkLogo', 'favicon'],
        ])->withHostDefaults($host);

        $this->assertSame($asset, $inherited->asset('lightLogo'));
        $this->assertNull($cleared->asset('lightLogo'));
        $this->assertNull($cleared->asset('darkLogo'));
        $this->assertNull($cleared->asset('favicon'));
    }
}
