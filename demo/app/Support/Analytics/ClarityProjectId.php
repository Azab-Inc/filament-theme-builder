<?php

declare(strict_types=1);

namespace App\Support\Analytics;

final class ClarityProjectId
{
    private const PATTERN = '/^[A-Za-z0-9]{6,32}$/';

    public static function normalize(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $projectId = trim($value);

        return preg_match(self::PATTERN, $projectId) === 1 ? $projectId : null;
    }
}
