<?php

declare(strict_types=1);

require '__VENDOR_AUTOLOAD__';

use Filament\FilamentServiceProvider;
use Filament\Actions\ActionsServiceProvider;
use Filament\Support\SupportServiceProvider;
use Filament\Notifications\NotificationsServiceProvider;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Config\Repository;
use Illuminate\Filesystem\FilesystemServiceProvider;
use Illuminate\Encryption\EncryptionServiceProvider;
use Illuminate\Foundation\Providers\FoundationServiceProvider;
use Illuminate\Auth\AuthServiceProvider;
use Illuminate\Hashing\HashServiceProvider;
use Illuminate\Session\SessionServiceProvider;
use Illuminate\Database\DatabaseServiceProvider;
use Illuminate\Cookie\CookieServiceProvider;
use Illuminate\Translation\TranslationServiceProvider;
use Illuminate\View\ViewServiceProvider;
use Illuminate\Support\Facades\Facade;
use Livewire\LivewireServiceProvider;
use BladeUI\Icons\BladeIconsServiceProvider;
use BladeUI\Heroicons\BladeHeroiconsServiceProvider;

$basePath = sys_get_temp_dir() . '/ftb-clean-complete-' . bin2hex(random_bytes(6));
putenv('APP_KEY=base64:' . base64_encode(str_repeat('x', 32)));
mkdir($basePath . '/app/Providers/Filament', 0777, true);
mkdir($basePath . '/routes', 0777, true);
mkdir($basePath . '/resources/views', 0777, true);
mkdir($basePath . '/resources/css/filament/admin', 0777, true);
mkdir($basePath . '/bootstrap/cache', 0777, true);
mkdir($basePath . '/storage/framework/views', 0777, true);
mkdir($basePath . '/config', 0777, true);
mkdir($basePath . '/public/build/assets', 0777, true);
$themeCss = (string) getenv('FTB_COMPLETE_THEME_CSS');
file_put_contents($basePath . '/resources/css/filament/admin/theme.css', $themeCss);
file_put_contents($basePath . '/public/build/assets/theme-admin.css', $themeCss);
file_put_contents($basePath . '/public/build/manifest.json', json_encode([
    'resources/css/filament/admin/theme.css' => ['file' => 'assets/theme-admin.css', 'src' => 'resources/css/filament/admin/theme.css', 'isEntry' => true],
], JSON_THROW_ON_ERROR));
file_put_contents($basePath . '/app/Providers/Filament/AdminPanelProvider.php', (string) getenv('FTB_COMPLETE_PROVIDER'));
require $basePath . '/app/Providers/Filament/AdminPanelProvider.php';
file_put_contents($basePath . '/config/app.php', "<?php return ['env' => 'testing', 'debug' => true, 'key' => 'base64:" . base64_encode(str_repeat('x', 32)) . "', 'cipher' => 'AES-256-CBC', 'providers' => [], 'aliases' => []];");
file_put_contents($basePath . '/config/view.php', "<?php return ['paths' => [" . var_export($basePath . '/resources/views', true) . "], 'compiled' => " . var_export($basePath . '/storage/framework/views', true) . "]; ");
file_put_contents($basePath . '/config/blade-heroicons.php', "<?php return ['prefix' => 'heroicon', 'class' => '', 'attributes' => [], 'fallback' => ''];");
file_put_contents($basePath . '/config/session.php', "<?php return ['driver' => 'array', 'lifetime' => 120, 'expire_on_close' => false, 'encrypt' => false, 'files' => " . var_export($basePath . '/storage/framework/sessions', true) . ", 'connection' => null, 'table' => 'sessions', 'store' => null, 'lottery' => [2, 100], 'cookie' => 'clean-session', 'path' => '/', 'domain' => null, 'secure' => false, 'http_only' => true, 'same_site' => 'lax'];");
file_put_contents($basePath . '/config/database.php', "<?php return ['default' => 'sqlite', 'connections' => ['sqlite' => ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '', 'foreign_key_constraints' => false]]];");
file_put_contents($basePath . '/config/auth.php', "<?php return ['defaults' => ['guard' => 'web'], 'guards' => ['web' => ['driver' => 'session', 'provider' => 'users']], 'providers' => ['users' => ['driver' => 'database', 'table' => 'users']]];");
file_put_contents($basePath . '/routes/web.php', "<?php\n");
file_put_contents($basePath . '/composer.json', '{"name":"ftb/clean-complete-export-fixture","autoload":{"psr-4":{"App\\\\":"app/"}},"extra":{"laravel":{"dont-discover":[]}}}');

$application = Application::configure(basePath: $basePath)
    ->withRouting(web: $basePath . '/routes/web.php')
    ->withMiddleware(function (Middleware $middleware): void {})
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->render(function (\Throwable $exception) {
            if ($exception instanceof \Illuminate\Auth\AuthenticationException) {
                return redirect(\Filament\Facades\Filament::getLoginUrl());
            }
            throw $exception;
        });
    })
    ->create();
$application->instance('config', new Repository([
    'app' => ['env' => 'testing', 'debug' => true, 'key' => 'base64:' . base64_encode(str_repeat('x', 32)), 'cipher' => 'AES-256-CBC'],
    'view' => ['paths' => [$basePath . '/resources/views'], 'compiled' => $basePath . '/storage/framework/views'],
    'blade-heroicons' => ['prefix' => 'heroicon', 'class' => '', 'attributes' => [], 'fallback' => ''],
    'auth' => ['defaults' => ['guard' => 'web'], 'guards' => ['web' => ['driver' => 'session', 'provider' => 'users']], 'providers' => ['users' => ['driver' => 'database', 'table' => 'users']]],
    'session' => ['driver' => 'array', 'lifetime' => 120, 'expire_on_close' => false, 'encrypt' => false, 'files' => $basePath . '/storage/framework/sessions', 'connection' => null, 'table' => 'sessions', 'store' => null, 'lottery' => [2, 100], 'cookie' => 'clean-session', 'path' => '/', 'domain' => null, 'secure' => false, 'http_only' => true, 'same_site' => 'lax'],
    'database' => ['default' => 'sqlite', 'connections' => ['sqlite' => ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '', 'foreign_key_constraints' => false]]],
]));
Facade::setFacadeApplication($application);
$application->register(FilesystemServiceProvider::class);
$application->register(FoundationServiceProvider::class);
$application->register(AuthServiceProvider::class);
$application->register(HashServiceProvider::class);
$application->register(SessionServiceProvider::class);
$application->register(DatabaseServiceProvider::class);
$application->register(CookieServiceProvider::class);
$application->register(TranslationServiceProvider::class);
$application->register(EncryptionServiceProvider::class);
$application->register(ViewServiceProvider::class);
$application->register(LivewireServiceProvider::class);
$application->register(BladeIconsServiceProvider::class);
$application->register(BladeHeroiconsServiceProvider::class);
$application->register(SupportServiceProvider::class);
$application->register(NotificationsServiceProvider::class);
$application->register(ActionsServiceProvider::class);
$application->register(FilamentServiceProvider::class);
$application->register(\App\Providers\Filament\AdminPanelProvider::class);

$response = $application->handle(Request::create('/admin', 'GET'));
if ($response->isRedirection()) {
    $response = $application->handle(Request::create(parse_url($response->headers->get('Location'), PHP_URL_PATH), 'GET'));
}
if ($response->getStatusCode() !== 200) {
    throw new RuntimeException('Clean Filament complete-provider fixture returned HTTP ' . $response->getStatusCode() . ': ' . $response->getContent());
}
$html = $response->getContent();
if (! str_contains($html, '/build/assets/theme-admin.css')) {
    throw new RuntimeException('Clean Filament complete-provider fixture did not render the Vite theme stylesheet.');
}
$expectedBrand = (string) getenv('FTB_COMPLETE_EXPECT_BRAND_NAME');
if ($expectedBrand !== '' && ! str_contains($html, $expectedBrand)) {
    throw new RuntimeException('Clean Filament complete-provider fixture did not render the generated brand name.');
}

$panel = \Filament\Facades\Filament::getPanel('admin');
$width = $panel->getMaxContentWidth();

echo $html . "\n" . json_encode([
    'brandName' => (string) $panel->getBrandName(),
    'topNavigation' => $panel->hasTopNavigation(),
    'topbar' => $panel->hasTopbar(),
    'maxContentWidth' => is_object($width) && property_exists($width, 'value') ? $width->value : (is_string($width) ? $width : null),
    'sidebarCollapsible' => $panel->isSidebarCollapsibleOnDesktop(),
    'sidebarFullyCollapsible' => $panel->isSidebarFullyCollapsibleOnDesktop(),
    'icons' => $panel->getIcons(),
], JSON_THROW_ON_ERROR) . "\n";
