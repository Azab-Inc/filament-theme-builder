<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use App\Mcp\ThemeRelay\ProcessScope;
use App\Mcp\ThemeRelay\RelayClock;
use App\Mcp\ThemeRelay\RelayLifecycle;
use App\Mcp\ThemeRelay\RelayStore;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Tool;
use Throwable;

abstract class LocalThemeTool extends Tool
{
    public function __construct(protected ProcessScope $scope, protected RelayStore $store,
        protected RelayLifecycle $lifecycle, protected RelayClock $clock) {}

    public function toArray(): array
    {
        $tool = parent::toArray();
        $tool['inputSchema']['additionalProperties'] = false;

        return $tool;
    }

    /**
     * @param  list<string>  $keys
     * @return array<string, mixed>
     */
    protected function input(Request $request, array $keys): array
    {
        $input = $request->all();
        $actual = array_keys($input);
        sort($actual);
        $expected = $keys;
        sort($expected);
        if ($actual !== $expected) {
            throw new \InvalidArgumentException('invalid_input');
        }

        return $input;
    }

    /** @param callable(): array<string, mixed> $action */
    protected function safe(callable $action): ResponseFactory
    {
        try {
            return Response::structured($action());
        } catch (Throwable $error) {
            return Response::structured($this->safeError($error));
        }
    }

    /** @return array<string, mixed> */
    private function safeError(Throwable $error): array
    {
        if (! $error instanceof \InvalidArgumentException) {
            return ['error' => 'pairing_required'];
        }
        $category = $error->getMessage();
        if ($category === 'invalid_export_options') {
            return ['error' => 'invalid_export_options', 'field' => 'format/strategy',
                'expected' => ['json without strategy', 'vanilla or tailwind with minimal or fully-explicit strategy'],
                'next_step' => 'Choose an advertised CSS format/strategy, or omit both for canonical JSON.'];
        }
        if (in_array($category, ['pairing_required', 'pairing_expired', 'process_unbound'], true)) {
            return ['error' => 'pairing_required'];
        }
        if ($category === 'invalid_target') {
            return [
                'error' => 'invalid_target',
                'field' => 'target.kind',
                'expected' => ['semantic', 'semantic-border', 'raw', 'foundation', 'palette-base', 'palette-shade', 'user-color', 'user-palette-base', 'user-palette-shade', 'panel-branding'],
                'next_step' => 'call local_theme_token_operation with action discover and use an advertised target shape',
            ];
        }
        if ($category === 'missing_value') {
            return ['error' => 'missing_value', 'field' => 'value', 'next_step' => 'provide a value for the selected target'];
        }
        if ($category === 'unsupported_custom_css') {
            return ['error' => 'unsupported_capability', 'capability' => 'customCss', 'next_step' => 'use a discovered typed target; unrestricted custom CSS is not available through MCP'];
        }
        if ($category === 'invalid_action') {
            return ['error' => 'invalid_action', 'field' => 'action', 'next_step' => 'call local_theme_token_operation with action discover'];
        }

        return ['error' => 'pairing_required'];
    }

    protected function boundedString(mixed $value, int $max, int $min = 1): string
    {
        if (! is_string($value) || mb_strlen($value) < $min || mb_strlen($value) > $max) {
            throw new \InvalidArgumentException('invalid_input');
        }

        return $value;
    }

    /** @return array<string, mixed> */
    protected function pairing(string $id): array
    {
        if (! preg_match('/\A[a-zA-Z0-9_-]{1,120}\z/', $id)) {
            throw new \RuntimeException('pairing_required');
        }
        $pair = json_decode((string) $this->store->read('pairing-'.$id), true);
        if (! is_array($pair) || ($pair['pairingId'] ?? null) !== $id
            || ! in_array($pair['status'] ?? null, ['pending', 'approved'], true)
            || ! is_int($pair['expiresAt'] ?? null) || $pair['expiresAt'] <= $this->clock->now()) {
            throw new \RuntimeException('pairing_required');
        }

        return $pair;
    }

    /** @return array<string, mixed> */
    protected function authorize(string $id): array
    {
        $pair = $this->pairing($id);
        if (($pair['status'] ?? null) !== 'approved' || ! is_string($pair['sessionId'] ?? null)
            || ! $this->lifecycle->authorize($id, $this->scope->processId, $this->clock->now())->ok) {
            throw new \RuntimeException('pairing_required');
        }
        $session = json_decode((string) $this->store->read('session-'.$pair['sessionId']), true);
        if (! is_array($session) || ($session['pairingId'] ?? null) !== $id
            || ($session['processId'] ?? null) !== $this->scope->processId) {
            throw new \RuntimeException('pairing_required');
        }

        return $session;
    }
}
