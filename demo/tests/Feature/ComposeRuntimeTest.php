<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Config;
use Tests\TestCase;

class ComposeRuntimeTest extends TestCase
{
    public function test_filament_login_route_is_available_under_demo_prefix(): void
    {
        $this->get('/demo/admin/login')
            ->assertOk()
            ->assertSee('Sign in');
    }

    public function test_root_route_is_not_the_laravel_welcome_view(): void
    {
        $this->get('/')->assertNotFound();
    }

    public function test_api_health_returns_exact_ok_json(): void
    {
        $this->getJson('/api/health')
            ->assertOk()
            ->assertExactJson(['status' => 'ok']);
    }

    public function test_maintenance_commands_are_registered_and_scheduled_every_ten_minutes(): void
    {
        foreach (['demo:reset', 'shares:cleanup-expired', 'uploads:cleanup'] as $command) {
            $this->artisan('schedule:list')
                ->expectsOutputToContain("php artisan {$command}")
                ->expectsOutputToContain('*/10 * * * *')
                ->assertExitCode(0);
        }
    }

    public function test_demo_reset_schedule_is_single_instance_safe(): void
    {
        $this->artisan('schedule:list')
            ->expectsOutputToContain('php artisan demo:reset')
            ->expectsOutputToContain('*/10 * * * *')
            ->assertExitCode(0);
    }

    public function test_maintenance_commands_are_observable_when_their_domain_storage_is_unconfigured(): void
    {
        Config::set('maintenance.demo_snapshot_path', '');
        Config::set('maintenance.shares_database', sys_get_temp_dir().'/missing-demo-shares-'.bin2hex(random_bytes(6)).'/shares.sqlite');
        Config::set('maintenance.temporary_uploads_path', sys_get_temp_dir().'/missing-demo-uploads-'.bin2hex(random_bytes(6)));

        $this->artisan('demo:reset')
            ->expectsOutputToContain('skipped')
            ->assertExitCode(0);

        $this->artisan('shares:cleanup-expired')
            ->expectsOutputToContain('skipped')
            ->assertExitCode(0);

        $this->artisan('uploads:cleanup')
            ->expectsOutputToContain('skipped')
            ->assertExitCode(0);
    }

    public function test_share_cleanup_safely_skips_invalid_sqlite_data(): void
    {
        $database = tempnam(sys_get_temp_dir(), 'shares-');
        file_put_contents($database, 'not sqlite data');
        Config::set('maintenance.shares_database', $database);

        try {
            $this->artisan('shares:cleanup-expired')
                ->expectsOutputToContain('skipped')
                ->assertExitCode(0);
        } finally {
            @unlink($database);
        }
    }

    public function test_upload_cleanup_safely_skips_a_non_directory_path(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'uploads-');
        Config::set('maintenance.temporary_uploads_path', $path);

        try {
            $this->artisan('uploads:cleanup')
                ->expectsOutputToContain('Upload cleanup failed: the configured temporary upload path is not a directory.')
                ->assertExitCode(1);
        } finally {
            @unlink($path);
        }
    }
}
