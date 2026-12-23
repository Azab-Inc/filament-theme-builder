<?php

namespace App\Support\Sharing;

final class SharePayloadValidator
{
    public const MAX_ENCODED_BYTES = 262_144;

    public const MAX_CUSTOM_CSS_BYTES = 65_536;

    /** @var list<string> */
    /** @var list<string> */
    private const CANONICAL_KEYS = [
        'schemaVersion',
        'colors',
        'foundations',
        'overrides',
        'rawOverrides',
        'customCss',
        'icons',
        'branding',
        'padding',
        'modeLinks',
        'borderEdges',
        'uniqueElementIds',
        'locks',
    ];

    /** @var list<string> */
    private const CANONICAL_KEYS_V11 = [
        'schemaVersion',
        'colors',
        'foundations',
        'overrides',
        'rawOverrides',
        'customCss',
        'icons',
        'branding',
        'padding',
        'modeLinks',
        'borderEdges',
        'uniqueElementIds',
        'locks',
        'charts',
    ];

    public static function validate(mixed $theme): ?string
    {
        $strict = $theme instanceof \stdClass;
        if (! ShareThemeStructureValidator::isMap($theme, $strict)) {
            return 'invalid_root';
        }

        $entries = ShareThemeStructureValidator::mapEntries($theme);
        $keys = array_keys($entries);
        sort($keys);
        $version = $entries['schemaVersion'] ?? null;
        if (! in_array($version, [10, 11], true)) {
            return 'invalid_version';
        }
        $canonical = $version === 11 ? self::CANONICAL_KEYS_V11 : self::CANONICAL_KEYS;
        sort($canonical);
        if ($keys !== $canonical) {
            return 'invalid_keys';
        }

        $colors = $entries['colors'] ?? null;
        if (! ShareThemeStructureValidator::isMap($colors, $strict)) {
            return 'invalid_colors';
        }
        $colorEntries = ShareThemeStructureValidator::mapEntries($colors);
        if (array_keys($colorEntries) !== ['primary']
            || ! ShareThemeStructureValidator::isHexColor($colorEntries['primary'] ?? null)) {
            return 'invalid_colors';
        }

        if (! is_string($entries['customCss'] ?? null)) {
            return 'invalid_custom_css_type';
        }
        if (strlen($entries['customCss']) > self::MAX_CUSTOM_CSS_BYTES || ! self::customCssIsSafe($entries['customCss'])) {
            return 'invalid_custom_css';
        }
        if (self::encodedLength($theme) > self::MAX_ENCODED_BYTES) {
            return 'payload_too_large';
        }

        return ShareThemeStructureValidator::validate($theme, $strict);
    }

    public static function encodedLength(mixed $theme): int
    {
        try {
            $encoded = json_encode($theme, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return PHP_INT_MAX;
        }

        return strlen($encoded);
    }

    private static function customCssIsSafe(string $css): bool
    {
        if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $css) === 1) {
            return false;
        }

        if (self::containsUnsafeToken($css)) {
            return false;
        }

        $withoutComments = self::stripComments($css);
        if ($withoutComments === null) {
            return false;
        }

        return ! self::containsUnsafeToken($withoutComments);
    }

    private static function containsUnsafeToken(string $css): bool
    {
        $compact = preg_replace('/\s+/', '', strtolower($css));

        if (! is_string($compact)) {
            return true;
        }

        foreach (['<', '\\', '@', 'url(', 'expression(', 'javascript:', 'behavior:', '-moz-binding'] as $token) {
            if (str_contains($compact, $token)) {
                return true;
            }
        }

        return false;
    }

    private static function stripComments(string $css): ?string
    {
        $result = '';
        $length = strlen($css);
        $offset = 0;

        while ($offset < $length) {
            $start = strpos($css, '/*', $offset);
            if ($start === false) {
                return $result.substr($css, $offset);
            }

            $result .= substr($css, $offset, $start - $offset);
            $end = strpos($css, '*/', $start + 2);
            if ($end === false) {
                return null;
            }

            $offset = $end + 2;
        }

        return $result;
    }
}
