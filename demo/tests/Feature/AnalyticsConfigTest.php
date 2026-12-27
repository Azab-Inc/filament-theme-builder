<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Config;
use Tests\TestCase;

class AnalyticsConfigTest extends TestCase
{
    public function test_clarity_is_disabled_by_default(): void
    {
        Config::set('analytics.clarity_project_id', null);

        $response = $this->getJson('/api/analytics-config');

        $response
            ->assertOk()
            ->assertExactJson([
                'version' => 1,
                'enabled' => false,
                'projectId' => null,
            ]);
        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
    }

    public function test_configured_project_id_is_trimmed_and_enables_clarity(): void
    {
        Config::set('analytics.clarity_project_id', '  abc123def4  ');

        $this->getJson('/api/analytics-config')
            ->assertOk()
            ->assertExactJson([
                'version' => 1,
                'enabled' => true,
                'projectId' => 'abc123def4',
            ]);
    }

    public function test_invalid_project_ids_fail_closed(): void
    {
        foreach ([null, '', '   ', 'short', 'has space', '../abc123def4', '<script>abc123</script>', 'abc123def4/extra', 'abc123def4?x=1', 1234] as $value) {
            Config::set('analytics.clarity_project_id', $value);

            $this->getJson('/api/analytics-config')
                ->assertOk()
                ->assertExactJson([
                    'version' => 1,
                    'enabled' => false,
                    'projectId' => null,
                ]);
        }
    }

    public function test_analytics_config_reads_the_deployment_environment_variable(): void
    {
        $previous = getenv('FTB_CLARITY_PROJECT_ID');
        putenv('FTB_CLARITY_PROJECT_ID=env123456');
        $_ENV['FTB_CLARITY_PROJECT_ID'] = 'env123456';
        $_SERVER['FTB_CLARITY_PROJECT_ID'] = 'env123456';

        try {
            $config = require base_path('config/analytics.php');

            $this->assertSame('env123456', $config['clarity_project_id']);
        } finally {
            if ($previous === false) {
                putenv('FTB_CLARITY_PROJECT_ID');
                unset($_ENV['FTB_CLARITY_PROJECT_ID'], $_SERVER['FTB_CLARITY_PROJECT_ID']);
            } else {
                putenv('FTB_CLARITY_PROJECT_ID='.$previous);
                $_ENV['FTB_CLARITY_PROJECT_ID'] = $previous;
                $_SERVER['FTB_CLARITY_PROJECT_ID'] = $previous;
            }
        }
    }

    public function test_response_is_not_cached_and_leaks_no_application_secrets(): void
    {
        Config::set('app.key', 'base64:secret-application-key-value');
        Config::set('analytics.clarity_project_id', 'abc123def4');

        $response = $this->getJson('/api/analytics-config');

        $response->assertOk();
        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
        $this->assertStringNotContainsString('secret-application-key-value', $response->getContent());
    }
}
