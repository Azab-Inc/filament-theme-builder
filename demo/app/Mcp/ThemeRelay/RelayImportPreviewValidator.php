<?php

declare(strict_types=1);

namespace App\Mcp\ThemeRelay;

final class RelayImportPreviewValidator
{
    /** @param array<string, mixed> $preview */
    public static function valid(array $preview): bool
    {
        $keys = ['sourceVersion', 'targetVersion', 'migrationPath', 'displayName', 'summary', 'payloadDigest', 'byteLength'];
        $warningKeys = [...$keys, 'warnings'];
        $actual = array_keys($preview);
        $allowed = [$keys, [...$keys, 'candidateDigest'], [...$keys, 'mutationResult'], [...$keys, 'candidateDigest', 'mutationResult'], $warningKeys, [...$warningKeys, 'candidateDigest'], [...$warningKeys, 'mutationResult'], [...$warningKeys, 'candidateDigest', 'mutationResult']];
        sort($actual);
        sort($keys);

        return in_array($actual, array_map(static function (array $item): array {
            sort($item);

            return $item;
        }, $allowed), true)
            && in_array($preview['sourceVersion'], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], true)
            && in_array($preview['targetVersion'], [4, 5, 6, 7, 8, 9, 10, 11], true) && is_array($preview['migrationPath'])
           && array_filter($preview['migrationPath'], static fn (mixed $version): bool => ! is_int($version)) === []
           && is_string($preview['displayName']) && mb_strlen($preview['displayName']) <= 120
            && is_array($preview['summary']) && count($preview['summary']) <= 32
            && array_filter($preview['summary'], static fn (mixed $line): bool => ! is_string($line) || mb_strlen($line) > 256) === []
            && (! array_key_exists('warnings', $preview) || (is_array($preview['warnings']) && count($preview['warnings']) <= 16
            && array_filter($preview['warnings'], static fn (mixed $warning): bool => ! self::validWarning($warning)) === []))
           && is_string($preview['payloadDigest']) && preg_match('/\A[a-f0-9]{64}\z/', $preview['payloadDigest']) === 1
            && (! array_key_exists('candidateDigest', $preview) || (is_string($preview['candidateDigest']) && preg_match('/\A[a-f0-9]{64}\z/', $preview['candidateDigest']) === 1))
            && is_int($preview['byteLength']) && $preview['byteLength'] >= 0
            && $preview['byteLength'] <= RelayLimits::MAX_THEME_BYTES
            && (! array_key_exists('mutationResult', $preview) || self::validMutationResult($preview['mutationResult']));
    }

    private static function validWarning(mixed $warning): bool
    {
        return is_array($warning) && array_keys($warning) === ['code', 'mode', 'path', 'message']
            && in_array($warning['code'] ?? null, ['missing-explicit-path', 'derived-palette-shade'], true)
            && in_array($warning['mode'] ?? null, ['light', 'dark', 'shared'], true)
            && is_string($warning['path'] ?? null) && mb_strlen($warning['path']) <= 160
            && is_string($warning['message'] ?? null) && mb_strlen($warning['message']) <= 256;
    }

    private static function validMutationResult(mixed $result): bool
    {
        if (! is_array($result) || ! isset($result['ok'], $result['applied'], $result['skipped']) || ! is_bool($result['ok']) || ! is_array($result['applied']) || ! is_array($result['skipped']) || count($result['applied']) > 256 || count($result['skipped']) > 256) {
            return false;
        }
        if (array_key_exists('effectiveDiff', $result) && (! is_array($result['effectiveDiff']) || count($result['effectiveDiff']) > 256)) {
            return false;
        }
        if (array_key_exists('previewStatus', $result) && ! in_array($result['previewStatus'], ['applied', 'rejected', 'pending', 'unavailable'], true)) {
            return false;
        }
        if (array_key_exists('persisted', $result) && ! is_bool($result['persisted'])) {
            return false;
        }
        if (array_key_exists('observed', $result) && $result['observed'] !== false) {
            return false;
        }

        return true;
    }
}
