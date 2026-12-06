<?php

declare(strict_types=1);

namespace App\Mcp\ThemeRelay;

final class OperationResultWriter
{
    private readonly RelayRecordReader $reader;

    public function __construct(private readonly RelayStore $store, private readonly RelayClock $clock,
        private readonly ImportGrantResultLifecycle $grants)
    {
        $this->reader = new RelayRecordReader($store);
    }

    /**
     * @param  array<string, mixed>  $session
     * @param  array<string, mixed>  $operation
     * @param  array<string, mixed>  $result
     */
    public function completeImport(string $id, array $operation, array $result, array $session): bool
    {
        $keys = array_keys($result);
        sort($keys);
        $allowedKeySets = [['digest', 'grantId', 'recordId', 'version']];
        if (in_array($operation['kind'] ?? null, ['import', 'lock-preview'], true)) {
            $allowedKeySets[] = ['digest', 'grantId', 'mutationResult', 'recordId', 'version'];
        }
        $matchesAllowedKeys = array_filter($allowedKeySets, static function (array $allowedKeys) use ($keys): bool {
            sort($allowedKeys);

            return $keys === $allowedKeys;
        }) !== [];
        if (! $matchesAllowedKeys || ($result['version'] ?? null) !== 1
            || ! is_string($result['grantId']) || ! preg_match('/\A[a-f0-9]{64}\z/', $result['grantId']) || ! is_string($result['recordId'])
            || ($result['digest'] ?? null) !== $operation['digest']
            || (array_key_exists('mutationResult', $result) && ! $this->validMutationResult($result['mutationResult']))
            || ! $this->grants->acknowledge($result['grantId'], $id, $operation['digest'], $result['recordId'], $session['sessionId'])) {
            return false;
        }

        return $this->mutate($id, function (array $record) use ($result, $session, $operation): ?array {
            if (($record['pairingId'] ?? null) !== $session['pairingId'] || ($record['processId'] ?? null) !== $session['processId']) {
                return null;
            }
            if (($record['status'] ?? null) === 'approved') {
                return ($record['recordId'] ?? null) === $result['recordId'] ? $record : null;
            }
            if (($record['status'] ?? null) !== 'pending' || ($record['expiresAt'] ?? 0) <= $this->clock->now()) {
                return null;
            }
            $record['status'] = 'approved';
            $record['recordId'] = $result['recordId'];
            if (in_array($operation['kind'] ?? null, ['import', 'lock-preview'], true) && array_key_exists('mutationResult', $result)) {
                $record['mutationResult'] = $result['mutationResult'];
            }

            return $record;
        });
    }

    private function validMutationResult(mixed $result): bool
    {
        if (! is_array($result) || array_diff(array_keys($result), ['ok', 'applied', 'skipped', 'themeId', 'revision', 'persisted', 'previewStatus', 'previewAck', 'observed', 'effectiveDiff', 'error']) !== [] || ! isset($result['ok'], $result['applied'], $result['skipped']) || ! is_bool($result['ok']) || ! self::validIdentityList($result['applied']) || ! self::validSkippedList($result['skipped'])) {
            return false;
        }
        if (array_key_exists('themeId', $result) && (! is_string($result['themeId']) || mb_strlen($result['themeId']) > 120)) {
            return false;
        }
        if (array_key_exists('revision', $result) && (! is_int($result['revision']) || $result['revision'] < 0)) {
            return false;
        }
        if (array_key_exists('persisted', $result) && ! is_bool($result['persisted'])) {
            return false;
        }
        if (array_key_exists('previewStatus', $result) && ! in_array($result['previewStatus'], ['applied', 'rejected', 'pending', 'unavailable'], true)) {
            return false;
        }
        if (array_key_exists('observed', $result) && $result['observed'] !== false) {
            return false;
        }
        if (array_key_exists('previewAck', $result) && ! self::validPreviewAck($result['previewAck'], $result['previewStatus'] ?? null, $result)) {
            return false;
        }
        if (! array_key_exists('effectiveDiff', $result)) {
            return true;
        }
        if (! is_array($result['effectiveDiff']) || count($result['effectiveDiff']) > 256) {
            return false;
        }
        foreach ($result['effectiveDiff'] as $diff) {
            if (! is_array($diff) || array_keys($diff) !== ['identity', 'before', 'after'] || ! is_string($diff['identity']) || mb_strlen($diff['identity']) > 200 || ! self::validThemeValue($diff['before']) || ! self::validThemeValue($diff['after'])) {
                return false;
            }
        }

        return true;
    }

    private static function validIdentityList(mixed $values): bool
    {
        return is_array($values) && count($values) <= 256 && array_filter($values, static fn (mixed $value): bool => ! is_string($value) || mb_strlen($value) > 200) === [];
    }

    private static function validSkippedList(mixed $values): bool
    {
        if (! is_array($values) || count($values) > 256) {
            return false;
        }
        foreach ($values as $value) {
            if (! is_array($value) || array_keys($value) !== ['identity', 'reason'] || ! is_string($value['identity'] ?? null) || mb_strlen($value['identity']) > 200 || ! in_array($value['reason'] ?? null, ['locked', 'invalid', 'unresolved', 'incompatible', 'stale', 'materialization-failed'], true)) {
                return false;
            }
        }

        return true;
    }

    private static function validThemeValue(mixed $value, int $depth = 0): bool
    {
        if ($depth > 8) {
            return false;
        }
        if ($value === null || is_bool($value) || is_int($value) || (is_float($value) && is_finite($value)) || is_string($value)) {
            return ! is_string($value) || mb_strlen($value) <= 512;
        }
        if (is_array($value)) {
            if (count($value) > 64) {
                return false;
            }
            foreach ($value as $key => $child) {
                if ((is_string($key) && (mb_strlen($key) > 120 || ! in_array($key, ['kind', 'name', 'family', 'provider'], true))) || ! self::validThemeValue($child, $depth + 1)) {
                    return false;
                }
            }

            return true;
        }

        return false;
    }

    /** @param array<string, mixed> $mutationResult */
    private static function validPreviewAck(mixed $ack, mixed $previewStatus, array $mutationResult): bool
    {
        if (! is_array($ack) || array_diff(array_keys($ack), ['themeId', 'revision', 'identities', 'nonce', 'mode']) !== [] || ! isset($ack['themeId'], $ack['revision'], $ack['identities']) || ! is_string($ack['themeId']) || mb_strlen($ack['themeId']) > 120 || ! is_int($ack['revision']) || $ack['revision'] < 0 || ! is_array($ack['identities']) || count($ack['identities']) > 256) {
            return false;
        }
        if (array_key_exists('themeId', $mutationResult) && $ack['themeId'] !== $mutationResult['themeId']) {
            return false;
        }
        if (array_key_exists('revision', $mutationResult) && $ack['revision'] !== $mutationResult['revision']) {
            return false;
        }
        $expectedIdentities = array_merge($mutationResult['applied'], array_map(static fn (array $entry): string => $entry['identity'], $mutationResult['skipped']));
        $ackIdentities = $ack['identities'];
        sort($expectedIdentities);
        sort($ackIdentities);
        if ($ackIdentities !== $expectedIdentities) {
            return false;
        }
        if (in_array($previewStatus, ['applied', 'rejected'], true) && (! is_string($ack['nonce'] ?? null) || ! preg_match('/\A[a-f0-9]{64}\z/', $ack['nonce']))) {
            return false;
        }
        if (array_key_exists('nonce', $ack) && (! is_string($ack['nonce']) || ! preg_match('/\A[a-f0-9]{64}\z/', $ack['nonce']))) {
            return false;
        }
        if (array_key_exists('mode', $ack) && ! in_array($ack['mode'], ['light', 'dark'], true)) {
            return false;
        }
        foreach ($ack['identities'] as $identity) {
            if (! is_string($identity) || mb_strlen($identity) > 200) {
                return false;
            }
        }

        return count($ack) <= 5;
    }

    /** @param array<string, mixed> $session */
    public function reject(string $id, mixed $category, array $session, mixed $details = null): bool
    {
        if (! is_string($category) || ! in_array($category,
            ['invalid_theme', 'invalid_target', 'locked', 'unsupported_custom_css', 'theme_unavailable', 'operation_failed', 'stale_revision', 'apply_failed'], true) || ($details !== null && ! self::validErrorDetails($details))) {
            return false;
        }

        return $this->mutate($id, function (array $record) use ($category, $details, $session): ?array {
            if (($record['pairingId'] ?? null) !== $session['pairingId'] || ($record['processId'] ?? null) !== $session['processId']
                || ($record['status'] ?? null) !== 'pending' || ($record['expiresAt'] ?? 0) <= $this->clock->now()) {
                return null;
            }
            $record['status'] = 'rejected';
            $record['errorCategory'] = $category;
            if ($details !== null) {
                $record['errorDetails'] = $details;
            }
            $this->store->delete('payload-'.$record['operationId']);

            return $record;
        });
    }

    private static function validErrorDetails(mixed $details): bool
    {
        if (! is_array($details) || count($details) > 3) {
            return false;
        }
        foreach ($details as $key => $value) {
            if (! in_array($key, ['field', 'expected', 'nextStep'], true) || (is_string($value) && mb_strlen($value) > 120)) {
                return false;
            }
            if (is_array($value) && (count($value) > 16 || array_filter($value, static fn (mixed $item): bool => ! is_string($item) || mb_strlen($item) > 80) !== [])) {
                return false;
            }
            if (! is_string($value) && ! is_array($value)) {
                return false;
            }
        }

        return true;
    }

    private function mutate(string $id, callable $change): bool
    {
        $lock = RelayRecordLock::acquire($this->store, 'operation-'.$id);
        try {
            $record = $this->reader->read('operation-'.$id);
            $updated = $record ? $change($record) : null;
            if ($updated === null) {
                return false;
            }
            $this->store->atomicWrite('operation-'.$id, json_encode($updated, JSON_THROW_ON_ERROR));

            return true;
        } finally {
            $lock->release();
        }
    }
}
