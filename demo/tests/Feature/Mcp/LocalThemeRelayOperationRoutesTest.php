<?php

declare(strict_types=1);

namespace Tests\Feature\Mcp;

use App\Mcp\ThemeRelay\FileRelayStore;
use App\Mcp\ThemeRelay\OperationPayloadLifecycle;
use App\Mcp\ThemeRelay\OperationStore;
use App\Mcp\ThemeRelay\RelayLifecycle;
use App\Mcp\ThemeRelay\RelayStore;
use Tests\TestCase;

final class LocalThemeRelayOperationRoutesTest extends TestCase
{
    private string $csrf = '';

    protected function setUp(): void
    {
        parent::setUp();
        $path = sys_get_temp_dir().'/ftb-op-route-'.bin2hex(random_bytes(8));
        config(['app.env' => 'testing', 'local-theme-relay.enabled' => true, 'local-theme-relay.origin' => 'http://localhost:8000',
            'local-theme-relay.host' => 'localhost:8000', 'local-theme-relay.storage_path' => $path]);
        $this->app->instance(RelayStore::class, new FileRelayStore($path));
        $this->withCredentials();
        $bootstrap = $this->withHeader('Host', 'localhost:8000')->withHeader('Origin', 'http://localhost:8000')
            ->get('/local-theme/relay/bootstrap');
        $bootstrap->assertOk();
        $this->csrf = $bootstrap->json('csrfToken');
        $this->withCookie((string) config('session.cookie'), $bootstrap->getCookie((string) config('session.cookie'))->getValue());
    }

    public function test_import_payload_receipt_preview_grant_and_result_routes(): void
    {
        [$pairingId, $sessionId] = $this->approvedPairing();
        $payload = '{"version":4,"name":"Example"}';
        $digest = hash('sha256', $payload);
        $operation = $this->app->make(OperationStore::class)->create('import', $pairingId, 'mcp-process', $digest);
        self::assertTrue($this->app->make(OperationPayloadLifecycle::class)->publish(
            $operation, $pairingId, 'mcp-process', $payload, 'filament-theme.json', 'Example'));
        $this->relayPost('/local-theme/relay/sessions/poll', ['version' => 1, 'sessionId' => $sessionId])
            ->assertOk()->assertExactJson(['version' => 1, 'operations' => [[
                'operationId' => $operation, 'kind' => 'import', 'status' => 'pending',
            ]]]);
        $this->get('/local-theme/relay/operations/'.$operation.'/payload')->assertOk()->assertExactJson([
            'version' => 1, 'operationId' => $operation, 'payload' => $payload,
            'filename' => 'filament-theme.json', 'proposedName' => 'Example', 'digest' => $digest,
            'byteLength' => strlen($payload),
        ]);
        $this->relayPost('/local-theme/relay/operations/'.$operation.'/receipt', [
            'version' => 1, 'digest' => $digest, 'received' => true,
        ])->assertOk()->assertExactJson(['version' => 1, 'status' => 'received']);
        $this->relayPost('/local-theme/relay/operations/'.$operation.'/receipt', [
            'version' => 1, 'digest' => $digest, 'received' => true,
        ])->assertNotFound();
        $preview = ['sourceVersion' => 4, 'targetVersion' => 4, 'migrationPath' => [4], 'displayName' => 'Example',
            'summary' => ['One change'], 'warnings' => [['code' => 'missing-explicit-path', 'mode' => 'shared', 'path' => 'foundations.radius', 'message' => 'Review imported radius provenance.']], 'payloadDigest' => $digest, 'byteLength' => strlen($payload)];
        $this->relayPost('/local-theme/relay/operations/'.$operation.'/preview', ['version' => 1, 'preview' => $preview])
            ->assertOk()->assertExactJson(['version' => 1, 'status' => 'pending', 'digest' => $digest]);
        self::assertSame($preview['warnings'], $this->app->make(OperationStore::class)->read($operation)['preview']['warnings']);
        $grantIssuedAt = time();
        $grantResponse = $this->relayPost('/local-theme/relay/operations/'.$operation.'/authorize-apply', [
            'version' => 1, 'digest' => $digest, 'revision' => 2, 'displayName' => 'Example',
        ])->assertOk();
        self::assertSame(['version', 'status', 'grantId', 'grantExpiresAt'], array_keys($grantResponse->json()));
        self::assertSame(['version' => 1, 'status' => 'pending'], array_intersect_key($grantResponse->json(), ['version' => true, 'status' => true]));
        self::assertIsInt($grantResponse->json('grantExpiresAt'));
        self::assertGreaterThanOrEqual($grantIssuedAt + 4, $grantResponse->json('grantExpiresAt'));
        self::assertLessThanOrEqual($grantIssuedAt + 5, $grantResponse->json('grantExpiresAt'));
        $grant = $grantResponse->json('grantId');
        self::assertIsString($grant);
        $this->relayPost('/local-theme/relay/operations/'.$operation.'/result', [
            'version' => 1, 'grantId' => $grant, 'recordId' => str_repeat('f', 64), 'digest' => $digest,
            'mutationResult' => ['ok' => true, 'applied' => [], 'skipped' => []],
        ])->assertOk()->assertExactJson(['version' => 1, 'status' => 'approved']);
        $this->get('/local-theme/relay/operations/'.$operation.'/result')->assertOk()->assertExactJson([
            'version' => 1, 'operationId' => $operation, 'kind' => 'import', 'status' => 'approved', 'recordId' => str_repeat('f', 64),
        ]);
    }

    public function test_import_result_route_rejects_malformed_bounded_mutation_results_without_approving_or_mutating(): void
    {
        foreach ([
            ['ok' => true, 'applied' => [], 'skipped' => [], 'extra' => 'nope'],
            ['ok' => true, 'applied' => [], 'skipped' => [], 'effectiveDiff' => [['identity' => 'foundation.radius:shared', 'before' => ['secret' => 'token'], 'after' => 'lg']]],
            ['ok' => true, 'applied' => [], 'skipped' => [], 'effectiveDiff' => [['identity' => 'foundation.radius:shared', 'before' => str_repeat('x', 513), 'after' => 'lg']]],
            ['ok' => true, 'applied' => [['secret' => 'token']], 'skipped' => []],
            ['ok' => true, 'applied' => [], 'skipped' => [['identity' => 'foundation.radius:shared', 'reason' => 'forged']]],
            ['ok' => true, 'applied' => [], 'skipped' => [['identity' => ['secret' => 'token'], 'reason' => 'locked']]],
            ['ok' => true, 'applied' => [], 'skipped' => [], 'previewStatus' => 'applied', 'previewAck' => ['themeId' => 'theme-1', 'revision' => 2, 'mode' => 'light', 'identities' => []]],
            ['ok' => true, 'applied' => ['foundation.radius:shared'], 'skipped' => [], 'themeId' => 'theme-1', 'revision' => 2, 'previewStatus' => 'applied', 'previewAck' => ['themeId' => 'theme-1', 'revision' => 2, 'identities' => ['foundation.radius:shared'], 'nonce' => str_repeat('a', 64), 'mode' => 'light', 'forged' => true]],
            ['ok' => true, 'applied' => ['foundation.radius:shared'], 'skipped' => [], 'themeId' => 'theme-1', 'revision' => 2, 'previewStatus' => 'applied', 'previewAck' => ['themeId' => 'other-theme', 'revision' => 2, 'identities' => ['foundation.radius:shared'], 'nonce' => str_repeat('a', 64), 'mode' => 'light']],
            ['ok' => true, 'applied' => ['foundation.radius:shared'], 'skipped' => [], 'themeId' => 'theme-1', 'revision' => 2, 'previewStatus' => 'applied', 'previewAck' => ['themeId' => 'theme-1', 'revision' => 9, 'identities' => ['foundation.radius:shared'], 'nonce' => str_repeat('a', 64), 'mode' => 'light']],
            ['ok' => true, 'applied' => ['foundation.radius:shared'], 'skipped' => [], 'themeId' => 'theme-1', 'revision' => 2, 'previewStatus' => 'applied', 'previewAck' => ['themeId' => 'theme-1', 'revision' => 2, 'identities' => [], 'nonce' => str_repeat('a', 64), 'mode' => 'light']],
        ] as $mutation) {
            [$operation, $digest, $grant] = $this->createImportGrant();
            $response = $this->relayPost('/local-theme/relay/operations/'.$operation.'/result', [
                'version' => 1, 'grantId' => $grant, 'recordId' => str_repeat('f', 64), 'digest' => $digest, 'mutationResult' => $mutation,
            ]);
            $response->assertNotFound();
            $this->get('/local-theme/relay/operations/'.$operation.'/result')->assertOk()->assertJsonPath('status', 'pending');
        }
        $nested = static function (int $depth, mixed $leaf) use (&$nested): mixed {
            return $depth === 0 ? $leaf : [$nested($depth - 1, $leaf)];
        };
        foreach ([$nested(9, ['kind' => 'secret', 'value' => 'token']), $nested(8, array_fill(0, 65, 'x'))] as $before) {
            [$operation, $digest, $grant] = $this->createImportGrant();
            $this->relayPost('/local-theme/relay/operations/'.$operation.'/result', [
                'version' => 1, 'grantId' => $grant, 'recordId' => str_repeat('f', 64), 'digest' => $digest,
                'mutationResult' => ['ok' => true, 'applied' => [], 'skipped' => [], 'effectiveDiff' => [['identity' => 'foundation.radius:shared', 'before' => $before, 'after' => 'lg']]],
            ])->assertNotFound();
            $this->get('/local-theme/relay/operations/'.$operation.'/result')->assertOk()->assertJsonPath('status', 'pending');
        }
    }

    public function test_import_result_route_accepts_the_maximum_supported_theme_value_depth(): void
    {
        $nested = static function (int $depth, mixed $leaf) use (&$nested): mixed {
            return $depth === 0 ? $leaf : [$nested($depth - 1, $leaf)];
        };
        [$operation, $digest, $grant] = $this->createImportGrant();
        $this->relayPost('/local-theme/relay/operations/'.$operation.'/result', [
            'version' => 1, 'grantId' => $grant, 'recordId' => str_repeat('f', 64), 'digest' => $digest,
            'mutationResult' => ['ok' => true, 'applied' => [], 'skipped' => [], 'effectiveDiff' => [['identity' => 'foundation.radius:shared', 'before' => $nested(8, 'lg'), 'after' => 'xl']]],
        ])->assertOk()->assertExactJson(['version' => 1, 'status' => 'approved']);
        $this->get('/local-theme/relay/operations/'.$operation.'/result')->assertOk()->assertJsonPath('status', 'approved');
    }

    public function test_wrong_client_cannot_publish_import_result_or_mutate_operation(): void
    {
        [$operation, $digest, $grant] = $this->createImportGrant();
        $this->relay()->withHeader('X-FTB-Tab-Key', str_repeat('c', 64))->withHeader('X-CSRF-TOKEN', $this->csrf)->postJson('/local-theme/relay/operations/'.$operation.'/result', [
            'version' => 1, 'grantId' => $grant, 'recordId' => str_repeat('f', 64), 'digest' => $digest, 'mutationResult' => ['ok' => true, 'applied' => [], 'skipped' => []],
        ])->assertStatus(422);
        self::assertSame('pending', $this->app->make(OperationStore::class)->read($operation)['status']);
    }

    public function test_wrong_process_cannot_authorize_import_or_mutate_operation(): void
    {
        [$pairingId] = $this->approvedPairing();
        $payload = '{"version":4,"name":"Example"}';
        $digest = hash('sha256', $payload);
        $operation = $this->app->make(OperationStore::class)->create('import', $pairingId, 'different-process', $digest);
        self::assertTrue($this->app->make(OperationPayloadLifecycle::class)->publish(
            $operation, $pairingId, 'different-process', $payload, 'filament-theme.json', 'Example'));
        $this->relayPost('/local-theme/relay/operations/'.$operation.'/preview', [
            'version' => 1,
            'preview' => ['sourceVersion' => 4, 'targetVersion' => 4, 'migrationPath' => [4], 'displayName' => 'Example', 'summary' => [], 'payloadDigest' => $digest, 'byteLength' => strlen($payload)],
        ])->assertNotFound();
        $this->relayPost('/local-theme/relay/operations/'.$operation.'/authorize-apply', [
            'version' => 1, 'digest' => $digest, 'revision' => 2, 'displayName' => 'Example',
        ])->assertOk()->assertExactJson(['version' => 1, 'status' => 'rejected', 'errorCategory' => 'stale_revision']);
        self::assertSame('pending', $this->app->make(OperationStore::class)->read($operation)['status']);
    }

    /** @return array{string, string} */
    private function approvedPairing(): array
    {
        $pairingId = str_repeat('b', 64);
        $this->relayPost('/local-theme/relay/pairings', ['version' => 1, 'pairingId' => $pairingId])->assertOk();
        $pair = json_decode($this->app->make(RelayStore::class)->read('pairing-'.$pairingId), true);
        $claim = $this->relay()->get('/local-theme/relay/pairings/'.$pairingId)->assertOk()->json('claimId');
        $response = $this->relayPost('/local-theme/relay/pairings/'.$pairingId.'/approve', ['version' => 1, 'claimId' => $claim])->assertOk();
        self::assertTrue($this->app->make(RelayLifecycle::class)->bindPairing($pairingId, 'mcp-process', $pair['sessionId']));

        return [$pairingId, $response->json('sessionId')];
    }

    /** @return array{string, string, string} */
    private function createImportGrant(): array
    {
        $pairingId = bin2hex(random_bytes(32));
        [$pairingId, $sessionId] = $this->approvedPairingFor($pairingId);
        $payload = '{"version":4,"name":"Example"}';
        $digest = hash('sha256', $payload);
        $operation = $this->app->make(OperationStore::class)->create('import', $pairingId, 'mcp-process', $digest);
        self::assertTrue($this->app->make(OperationPayloadLifecycle::class)->publish($operation, $pairingId, 'mcp-process', $payload, 'filament-theme.json', 'Example'));
        $preview = ['sourceVersion' => 4, 'targetVersion' => 4, 'migrationPath' => [4], 'displayName' => 'Example', 'summary' => [], 'payloadDigest' => $digest, 'byteLength' => strlen($payload)];
        $this->relayPost('/local-theme/relay/operations/'.$operation.'/preview', ['version' => 1, 'preview' => $preview])->assertOk();
        $grant = $this->relayPost('/local-theme/relay/operations/'.$operation.'/authorize-apply', ['version' => 1, 'digest' => $digest, 'revision' => 2, 'displayName' => 'Example'])->assertOk()->json('grantId');

        return [$operation, $digest, $grant];
    }

    /** @return array{string, string} */
    private function approvedPairingFor(string $pairingId): array
    {
        $this->relayPost('/local-theme/relay/pairings', ['version' => 1, 'pairingId' => $pairingId])->assertOk();
        $pair = json_decode($this->app->make(RelayStore::class)->read('pairing-'.$pairingId), true);
        $claim = $this->relay()->get('/local-theme/relay/pairings/'.$pairingId)->assertOk()->json('claimId');
        $response = $this->relayPost('/local-theme/relay/pairings/'.$pairingId.'/approve', ['version' => 1, 'claimId' => $claim])->assertOk();
        self::assertTrue($this->app->make(RelayLifecycle::class)->bindPairing($pairingId, 'mcp-process', $pair['sessionId']));

        return [$pairingId, $response->json('sessionId')];
    }

    private function relayPost(string $uri, array $body)
    {
        return $this->relay()->withHeader('X-CSRF-TOKEN', $this->csrf)->postJson($uri, $body);
    }

    private function relay(): self
    {
        return $this->withHeader('Host', 'localhost:8000')->withHeader('Origin', 'http://localhost:8000')
            ->withHeader('X-FTB-Tab-Key', str_repeat('a', 64));
    }
}
