<?php

namespace App\Support\Sharing;

use JsonException;
use stdClass;

final class ShareThemeStructureValidator
{
    /** @var list<string> */
    private const PALETTES = ['primary', 'success', 'warning', 'danger', 'info', 'gray'];

    /** @var list<string> */
    private const SHADES = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];

    /** @var list<string> */
    private const SURFACES = ['page', 'sidebar', 'topbar', 'card', 'elevated', 'input'];

    /** @var list<string> */
    private const BORDERS = ['default', 'strong'];

    /** @var list<string> */
    private const TEXT = ['primary', 'muted', 'disabled'];

    /** @var list<string> */
    private const FONTS = ['body', 'heading', 'mono'];

    /** @var list<string> */
    private const SPACING = ['0', 'px', '0.5', '1', '1.5', '2', '3', '4', '6', '8'];

    /** @var list<string> */
    private const RAWS = [
        'color', 'background-color', 'border-color', 'border-width', 'border-top-color',
        'border-right-color', 'border-bottom-color', 'border-left-color', 'border-top-width',
        'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style',
        'border-right-style', 'border-bottom-style', 'border-left-style', 'border-radius',
        'box-shadow', 'opacity', 'padding', 'margin', 'font-family', 'font-size', 'font-weight',
        'line-height', 'letter-spacing', 'text-decoration', 'border-style', 'text-align', 'white-space',
    ];

    /** @var list<string> */
    private const PADDING_EDGES = ['top', 'right', 'bottom', 'left'];

    /** @var list<string> */
    private const PADDING_TARGETS = [
        'forms.input', 'forms.textarea', 'forms.select', 'forms.section', 'forms.section.header',
        'forms.section.content', 'tables.container', 'tables.header', 'tables.header-cell',
        'tables.cell.text', 'tables.cell.image', 'buttons.default',
    ];

    /** @var array<string, list<string>> */
    private const PADDING_VARIANTS = ['buttons.default' => ['primary', 'outlined']];

    /** @var array<string, list<string>> */
    private const PADDING_STATES = ['buttons.default' => ['disabled']];

    /** @var list<string> */
    private const BORDER_TARGETS = ['table.header', 'table.container', 'form.product-name', 'surface.section', 'surface.card'];

    /** @var list<string> */
    private const TAILWIND_FAMILIES = [
        'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky',
        'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose', 'slate', 'gray', 'zinc',
        'neutral', 'stone', 'mauve', 'olive', 'mist', 'taupe',
    ];

    /** @var list<string> */
    private const BRANDING_KEYS = [
        'appName', 'lightLogo', 'darkLogo', 'favicon', 'logoHeight', 'brandTypography',
        'contentWidth', 'sidebar', 'topNavigation', 'topbar', 'explicitSettings',
    ];

    private const SYSTEM_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

    public static function isMap(mixed $value, bool $strict): bool
    {
        if ($strict) {
            return $value instanceof stdClass;
        }

        return $value instanceof stdClass || (is_array($value) && ($value === [] || ! array_is_list($value)));
    }

    /** @return array<string, mixed> */
    public static function mapEntries(mixed $value): array
    {
        $source = $value instanceof stdClass ? get_object_vars($value) : (is_array($value) ? $value : []);
        $entries = [];
        foreach ($source as $key => $entry) {
            $entries[(string) $key] = $entry;
        }

        return $entries;
    }

    public static function isHexColor(mixed $value): bool
    {
        return is_string($value) && preg_match('/^#[\da-f]{6}(?:[\da-f]{2})?$/i', $value) === 1;
    }

    public static function validate(mixed $root, bool $strict): ?string
    {
        if (! self::isMap($root, $strict)) {
            return 'invalid_root';
        }

        $entries = self::mapEntries($root);
        if (! self::validateCharts($entries['charts'] ?? null, $strict, $entries['schemaVersion'] ?? null)
            || ! self::validateFoundations($entries['foundations'] ?? null, $strict)
            || ! self::validateIcons($entries['icons'] ?? null, $strict)
            || ! self::validateBranding($entries['branding'] ?? null, $strict)
            || ! self::validateOverrides($entries['overrides'] ?? null, $strict)
            || ! self::validateRawOverrides($entries['rawOverrides'] ?? null, $strict)
            || ! self::validatePadding($entries['padding'] ?? null, $strict)
            || ! self::validateBorderEdges($entries['borderEdges'] ?? null, $strict)
            || ! self::validateUniqueElementIds($entries['uniqueElementIds'] ?? null, $strict)) {
            return 'invalid_structure';
        }

        $rawOverrides = self::isList($entries['rawOverrides'] ?? null) ? $entries['rawOverrides'] : [];
        $uniqueAssignments = self::isList($entries['uniqueElementIds'] ?? null) ? $entries['uniqueElementIds'] : [];
        if (! self::validateRawUniqueReferences($rawOverrides, $uniqueAssignments, $strict)) {
            return 'invalid_structure';
        }

        $foundations = self::mapEntries($entries['foundations'] ?? null);
        if (! self::validateModeLinks($entries['modeLinks'] ?? null, $foundations['userTokens'] ?? null, $strict)
            || ! self::validateLocks($entries['locks'] ?? null, $strict)) {
            return 'invalid_structure';
        }

        return null;
    }

    private static function isList(mixed $value): bool
    {
        return is_array($value) && array_is_list($value);
    }

    /**
     * @param  array<string, mixed>  $entries
     * @param  list<string>  $required
     * @param  list<string>|null  $allowed
     */
    private static function onlyKeys(array $entries, array $required, ?array $allowed = null): bool
    {
        $allowed ??= $required;
        foreach (array_keys($entries) as $key) {
            if (! in_array((string) $key, $allowed, true)) {
                return false;
            }
        }
        foreach ($required as $key) {
            if (! self::hasMapKey($entries, $key)) {
                return false;
            }
        }

        return true;
    }

    /** @param array<array-key, mixed> $entries */
    private static function hasMapKey(array $entries, string $key): bool
    {
        if (array_key_exists($key, $entries)) {
            return true;
        }

        return preg_match('/^(?:0|[1-9]\d*)$/', $key) === 1 && array_key_exists((int) $key, $entries);
    }

    private static function isNumber(mixed $value): bool
    {
        return (is_int($value) || is_float($value)) && is_finite((float) $value);
    }

    private static function isPrimitive(mixed $value): bool
    {
        return is_string($value) || is_bool($value) || self::isNumber($value);
    }

    private static function nonEmptyString(mixed $value): bool
    {
        return is_string($value) && trim($value) !== '';
    }

    private static function validateFoundations(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }

        $entries = self::mapEntries($value);
        $keys = [
            'palettes', 'surfaces', 'borders', 'text', 'typography', 'spacing', 'density', 'radius',
            'borderWidth', 'shadow', 'explicitPaths', 'provenanceVersion', 'userTokens',
        ];
        if (! self::onlyKeys($entries, $keys)
            || $entries['provenanceVersion'] !== 1
            || ! self::validatePalettes($entries['palettes'], $strict)
            || ! self::validateUserTokens($entries['userTokens'], $strict)
            || ! self::validateExplicitPaths($entries['explicitPaths'], $entries['palettes'], $strict)) {
            return false;
        }

        $tokens = $entries['userTokens'];
        if (! self::validateModeCollection($entries['surfaces'], self::SURFACES, $strict, $tokens)
            || ! self::validateModeCollection($entries['borders'], self::BORDERS, $strict, $tokens)
            || ! self::validateModeCollection($entries['text'], self::TEXT, $strict, $tokens)
            || ! self::validateTypography($entries['typography'], $strict)
            || ! self::validateSpacing($entries['spacing'], $strict)) {
            return false;
        }

        return in_array($entries['density'], ['compact', 'default', 'spacious'], true)
            && in_array($entries['radius'], ['none', 'sm', 'md', 'lg', 'xl', 'full'], true)
            && in_array($entries['shadow'], ['none', 'sm', 'md', 'lg', 'xl'], true)
            && self::isNumber($entries['borderWidth'])
            && (float) $entries['borderWidth'] >= 0
            && (float) $entries['borderWidth'] <= 8;
    }

    private static function validatePalettes(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);
        if (! self::onlyKeys($entries, self::PALETTES)) {
            return false;
        }

        foreach (self::PALETTES as $name) {
            $palette = $entries[$name];
            if (! self::isMap($palette, $strict)) {
                return false;
            }
            $paletteEntries = self::mapEntries($palette);
            if (! self::onlyKeys($paletteEntries, ['base', 'shades', 'overrides'], ['base', 'shades', 'overrides', 'dark'])
                || ! self::isHexColor($paletteEntries['base'])
                || ! self::validateShadeMap($paletteEntries['shades'], $strict, true)
                || ! self::validateShadeMap($paletteEntries['overrides'], $strict, false)) {
                return false;
            }

            if (array_key_exists('dark', $paletteEntries)) {
                $dark = $paletteEntries['dark'];
                if (! self::isMap($dark, $strict)) {
                    return false;
                }
                $darkEntries = self::mapEntries($dark);
                if (! self::onlyKeys($darkEntries, [], ['base', 'shades', 'overrides'])) {
                    return false;
                }
                if (array_key_exists('base', $darkEntries) && ! self::isHexColor($darkEntries['base'])) {
                    return false;
                }
                if (array_key_exists('shades', $darkEntries) && ! self::validateShadeMap($darkEntries['shades'], $strict, false)) {
                    return false;
                }
                if (array_key_exists('overrides', $darkEntries) && ! self::validateShadeMap($darkEntries['overrides'], $strict, false)) {
                    return false;
                }
            }
        }

        return true;
    }

    private static function validateShadeMap(mixed $value, bool $strict, bool $requireAll): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);
        if ($requireAll && ! self::onlyKeys($entries, self::SHADES)) {
            return false;
        }
        foreach ($entries as $shade => $color) {
            if (! in_array((string) $shade, self::SHADES, true) || ! self::isHexColor($color)) {
                return false;
            }
        }

        return true;
    }

    /** @param list<string> $keys */
    private static function validateModeCollection(mixed $value, array $keys, bool $strict, mixed $tokens): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);
        if (! self::onlyKeys($entries, $keys)) {
            return false;
        }

        foreach ($keys as $key) {
            $pair = $entries[$key];
            if (! self::isMap($pair, $strict)) {
                return false;
            }
            $pairEntries = self::mapEntries($pair);
            if (! self::onlyKeys($pairEntries, ['light', 'dark'])) {
                return false;
            }
            if (! self::isColor($pairEntries['light'], $tokens, $strict)
                || ! self::isColor($pairEntries['dark'], $tokens, $strict)) {
                return false;
            }
        }

        return true;
    }

    private static function isColor(mixed $value, mixed $tokens, bool $strict): bool
    {
        if (! is_string($value)) {
            return false;
        }
        if (self::isHexColor($value) || $value === 'transparent') {
            return true;
        }
        if (preg_match('/^var\(--(?:ftb-palette-)?(?:primary|success|warning|danger|info|gray)-(?:50|100|200|300|400|500|600|700|800|900|950)\)$/', $value) === 1) {
            return true;
        }
        if (preg_match('/^var\(--(?:color-)?([a-z]+)-(?:50|100|200|300|400|500|600|700|800|900|950)\)$/', $value, $match) === 1
            && in_array($match[1], self::TAILWIND_FAMILIES, true)) {
            return true;
        }

        return self::hasUserTokenReference($tokens, $value, $strict);
    }

    private static function validateTypography(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);
        if (! self::onlyKeys($entries, self::FONTS)) {
            return false;
        }
        foreach (self::FONTS as $key) {
            if (! self::validateFoundationFont($entries[$key], $strict)) {
                return false;
            }
        }

        return true;
    }

    private static function validateFoundationFont(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);
        $kind = $entries['kind'] ?? null;
        if (! is_string($kind) || ! in_array($kind, ['system', 'curated', 'custom'], true)) {
            return false;
        }
        $allowed = $kind === 'curated' ? ['kind', 'name', 'family', 'provider'] : ['kind', 'name', 'family'];
        if (! self::onlyKeys($entries, ['kind', 'name', 'family'], $allowed)) {
            return false;
        }
        $name = $entries['name'];
        $family = $entries['family'];
        if (! is_string($name) || preg_match('/^[A-Za-z0-9][A-Za-z0-9 .,_-]*$/', $name) !== 1
            || ! is_string($family)) {
            return false;
        }
        if ($kind === 'curated') {
            if (($entries['provider'] ?? null) !== 'google-fonts'
                || ! in_array($name, ['Inter', 'Roboto'], true)
                || $family !== $name) {
                return false;
            }
        } elseif ($kind === 'custom' && $name !== $family) {
            return false;
        }

        $trustedMono = $kind === 'system' && $family === self::SYSTEM_MONO;
        if (! $trustedMono && (preg_match('/^[A-Za-z0-9][A-Za-z0-9 .,_-]*$/', $family) !== 1
            || preg_match('/url\s*\(|@import|[\x00-\x1f\x7f"\']/i', $family) === 1)) {
            return false;
        }

        return true;
    }

    private static function validateSpacing(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);
        if (! self::onlyKeys($entries, self::SPACING)) {
            return false;
        }
        foreach ($entries as $spacing) {
            if (! self::isNumber($spacing) || (float) $spacing < 0 || (float) $spacing > 256) {
                return false;
            }
        }

        return true;
    }

    private static function validateExplicitPaths(mixed $value, mixed $palettes, bool $strict): bool
    {
        if (! self::isList($value)) {
            return false;
        }
        $seen = [];
        foreach ($value as $path) {
            if (! is_string($path) || isset($seen[$path]) || ! self::isKnownExplicitPath($path)) {
                return false;
            }
            $seen[$path] = true;
            if (preg_match('/^palettes\.([a-z]+)\.(dark\.)?overrides\.(50|100|200|300|400|500|600|700|800|900|950)$/', $path, $match) === 1) {
                if (! self::isMap($palettes, $strict)) {
                    return false;
                }
                $palettesEntries = self::mapEntries($palettes);
                if (! array_key_exists($match[1], $palettesEntries) || ! self::isMap($palettesEntries[$match[1]], $strict)) {
                    return false;
                }
                $palette = self::mapEntries($palettesEntries[$match[1]]);
                $collection = $palette['overrides'] ?? null;
                if ($match[2] !== '') {
                    if (! array_key_exists('dark', $palette) || ! self::isMap($palette['dark'], $strict)) {
                        return false;
                    }
                    $dark = self::mapEntries($palette['dark']);
                    $collection = $dark['overrides'] ?? null;
                }
                if (! self::isMap($collection, $strict) || ! self::hasMapKey(self::mapEntries($collection), $match[3])) {
                    return false;
                }
            }
        }

        return true;
    }

    private static function isKnownExplicitPath(string $path): bool
    {
        if (in_array($path, ['density', 'radius', 'borderWidth', 'shadow'], true)) {
            return true;
        }
        if (preg_match('/^typography\.(?:body|heading|mono)$/', $path) === 1) {
            return true;
        }
        if (preg_match('/^spacing\.(?:0|px|0\.5|1|1\.5|2|3|4|6|8)$/', $path) === 1) {
            return true;
        }
        if (preg_match('/^(?:surfaces\.(?:page|sidebar|topbar|card|elevated|input)|borders\.(?:default|strong)|text\.(?:primary|muted|disabled))\.(?:light|dark)$/', $path) === 1) {
            return true;
        }

        return preg_match('/^palettes\.(?:primary|success|warning|danger|info|gray)\.(?:base|overrides\.(?:50|100|200|300|400|500|600|700|800|900|950)|dark\.(?:base|overrides\.(?:50|100|200|300|400|500|600|700|800|900|950)))$/', $path) === 1;
    }

    private static function validateUserTokens(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);
        if (! self::onlyKeys($entries, ['palettes', 'colors'])
            || ! self::isMap($entries['palettes'], $strict)
            || ! self::isMap($entries['colors'], $strict)) {
            return false;
        }
        $palettes = self::mapEntries($entries['palettes']);
        $colors = self::mapEntries($entries['colors']);
        if (count($palettes) + count($colors) > 64) {
            return false;
        }

        foreach (array_merge(array_keys($palettes), array_keys($colors)) as $name) {
            if (! self::validUserTokenName($name)) {
                return false;
            }
        }
        foreach ($palettes as $name => $palette) {
            if (array_key_exists($name, $colors) || ! self::isMap($palette, $strict)) {
                return false;
            }
            $paletteEntries = self::mapEntries($palette);
            if (! self::onlyKeys($paletteEntries, ['base', 'shades'])
                || ! self::validateModeValue($paletteEntries['base'], $strict)
                || ! self::isMap($paletteEntries['shades'], $strict)
                || ! self::onlyKeys(self::mapEntries($paletteEntries['shades']), self::SHADES)) {
                return false;
            }
            foreach (self::mapEntries($paletteEntries['shades']) as $shade => $modeValue) {
                if (! in_array((string) $shade, self::SHADES, true) || ! self::validateModeValue($modeValue, $strict)) {
                    return false;
                }
            }
        }
        foreach ($colors as $color) {
            if (! self::validateModeValue($color, $strict)) {
                return false;
            }
        }

        return true;
    }

    private static function validUserTokenName(string $name): bool
    {
        return preg_match('/^[a-z][a-z0-9-]{0,31}$/', $name) === 1
            && ! in_array($name, self::PALETTES, true);
    }

    private static function validateModeValue(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);
        if (! self::onlyKeys($entries, ['light'], ['light', 'dark'])
            || ! self::isHexColor($entries['light'])) {
            return false;
        }

        return ! array_key_exists('dark', $entries) || self::isHexColor($entries['dark']);
    }

    private static function hasUserTokenReference(mixed $tokens, string $reference, bool $strict): bool
    {
        if (! self::isMap($tokens, $strict)) {
            return false;
        }
        $entries = self::mapEntries($tokens);
        if (! self::isMap($entries['palettes'] ?? null, $strict) || ! self::isMap($entries['colors'] ?? null, $strict)) {
            return false;
        }
        if (preg_match('/^user\.palette\.([a-z][a-z0-9-]{0,31})\.(?:50|100|200|300|400|500|600|700|800|900|950)$/', $reference, $match) === 1) {
            return array_key_exists($match[1], self::mapEntries($entries['palettes']));
        }

        return preg_match('/^user\.color\.([a-z][a-z0-9-]{0,31})$/', $reference, $match) === 1
            && array_key_exists($match[1], self::mapEntries($entries['colors']));
    }

    private static function validateCharts(mixed $value, bool $strict, mixed $version): bool
    {
        if ($version === 10) {
            return $value === null;
        }
        if ($version !== 11 || ! self::isMap($value, $strict)) {
            return false;
        }
        $charts = self::mapEntries($value);
        if (count($charts) > 16) {
            return false;
        }
        foreach ($charts as $key => $chart) {
            if (preg_match('/\A[a-z][a-z0-9-]{0,63}\z/', $key) !== 1 || ! self::isMap($chart, $strict)) {
                return false;
            }
            $config = self::mapEntries($chart);
            foreach (array_keys($config) as $configKey) {
                if (! in_array($configKey, ['type', 'series'], true)) {
                    return false;
                }
            }
            if (array_key_exists('type', $config) && ! in_array($config['type'], ['line', 'bar', 'pie', 'doughnut', 'polarArea', 'radar', 'scatter', 'bubble'], true)) {
                return false;
            }
            if (array_key_exists('series', $config)) {
                if (! self::validateChartSeries($config['series'], $strict)) {
                    return false;
                }
            }
            if (! array_key_exists('type', $config) && ! array_key_exists('series', $config)) {
                return false;
            }
        }

        return true;
    }

    private static function validateChartSeries(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $series = self::mapEntries($value);
        if (count($series) < 1 || count($series) > 32) {
            return false;
        }
        foreach ($series as $index => $palette) {
            if (preg_match('/\A(?:0|[1-9]\d?)\z/', $index) !== 1 || (int) $index >= 32 || ! self::isMap($palette, $strict)) {
                return false;
            }
            $entries = self::mapEntries($palette);
            foreach (array_keys($entries) as $entryKey) {
                if (! in_array($entryKey, ['label', 'light', 'dark'], true)) {
                    return false;
                }
            }
            if (array_key_exists('label', $entries) && (! is_string($entries['label']) || $entries['label'] === '' || mb_strlen($entries['label']) > 120 || trim($entries['label']) !== $entries['label'] || preg_match('/[<>\x00-\x1f\x7f]/', $entries['label']) === 1)) {
                return false;
            }
            if (! array_key_exists('light', $entries) && ! array_key_exists('dark', $entries)) {
                return false;
            }
            foreach (['light', 'dark'] as $mode) {
                if (array_key_exists($mode, $entries) && ! self::validateChartColors($entries[$mode], $strict)) {
                    return false;
                }
            }
        }

        return true;
    }

    private static function validateChartColors(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $colors = self::mapEntries($value);
        if ($colors === []) {
            return false;
        }
        foreach ($colors as $field => $color) {
            if (! in_array($field, ['background', 'border', 'pointBackground', 'pointBorder', 'hoverBackground', 'hoverBorder'], true)) {
                return false;
            }
            if (! is_string($color) || strlen($color) > 64 || preg_match('/\A(?:#[\da-f]{6}(?:[\da-f]{2})?|rgba\(\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:0|1|0?\.\d+|1\.0+)\s*\))\z/i', $color) !== 1) {
                return false;
            }
        }

        return true;
    }

    private static function validateIcons(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);
        if (! self::onlyKeys($entries, ['pack', 'overrides'])
            || ! in_array($entries['pack'], ['default', 'solid', 'mini'], true)
            || ! self::isMap($entries['overrides'], $strict)) {
            return false;
        }
        $overrides = self::mapEntries($entries['overrides']);
        foreach ($overrides as $key => $icon) {
            if (! in_array($key, ['products', 'orders', 'customers', 'inventory'], true)
                || ! is_string($icon)
                || preg_match('/^heroicon-(?:o|s|m)-(?:shopping-bag|shopping-cart|users|archive-box|cube|star|bolt|heart|check-circle)$/', $icon) !== 1) {
                return false;
            }
        }

        return true;
    }

    private static function validateBranding(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);
        if (! self::onlyKeys($entries, self::BRANDING_KEYS)
            || ! is_string($entries['appName'])
            || preg_match("/^[\\p{L}\\p{N} .,_&'’()\\-]{1,100}$/u", $entries['appName']) !== 1) {
            return false;
        }

        foreach (['lightLogo', 'darkLogo', 'favicon'] as $key) {
            $asset = $entries[$key];
            if ($asset !== null && (! is_string($asset)
                || preg_match('/^[a-f0-9]{64}\/[a-f0-9]{40}\.(?:jpg|jpeg|png|webp)$/i', $asset) !== 1)) {
                return false;
            }
        }
        if (! is_string($entries['logoHeight'])
            || preg_match('/^(?:0|[1-9]\d?)(?:\.\d+)?(?:px|rem|em|vh|vw|%)$/', $entries['logoHeight']) !== 1
            || ! self::validateBrandingFont($entries['brandTypography'], $strict)
            || ! in_array($entries['contentWidth'], ['sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', 'full'], true)
            || ! in_array($entries['sidebar'], ['collapsible', 'fully-collapsible', 'top-navigation'], true)
            || ($entries['topNavigation'] !== null && ! is_bool($entries['topNavigation']))
            || ($entries['topbar'] !== null && ! is_bool($entries['topbar']))
            || ! self::isList($entries['explicitSettings'])) {
            return false;
        }

        $seen = [];
        foreach ($entries['explicitSettings'] as $setting) {
            if (! is_string($setting)
                || $setting === 'explicitSettings'
                || ! in_array($setting, self::BRANDING_KEYS, true)
                || isset($seen[$setting])) {
                return false;
            }
            $seen[$setting] = true;
        }

        return true;
    }

    private static function validateBrandingFont(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);
        $kind = $entries['kind'] ?? null;
        if (! is_string($kind) || ! in_array($kind, ['system', 'curated', 'custom'], true)) {
            return false;
        }
        $allowed = $kind === 'curated' ? ['kind', 'name', 'family', 'provider'] : ['kind', 'name', 'family'];
        if (! self::onlyKeys($entries, ['kind', 'name', 'family'], $allowed)) {
            return false;
        }
        $name = $entries['name'];
        $family = $entries['family'];
        if (! is_string($name) || ! is_string($family)) {
            return false;
        }
        if ($family !== self::SYSTEM_MONO
            && preg_match("/^[A-Za-z0-9][A-Za-z0-9 .,_'\"-]{0,99}$/", $family) !== 1) {
            return false;
        }
        if ($kind === 'curated') {
            return ($entries['provider'] ?? null) === 'google-fonts'
                && in_array($name, ['Inter', 'Roboto'], true)
                && $name === $family;
        }
        if ($kind === 'custom') {
            return $name === $family;
        }

        return $name === 'System' || $name === 'System Mono';
    }

    private static function validateOverrides(mixed $value, bool $strict): bool
    {
        if (! self::isList($value)) {
            return false;
        }
        $allowed = ['targetId', 'controlId', 'scope', 'componentId', 'variantId', 'stateId', 'value', 'darkValue', 'mode'];
        $seen = [];
        foreach ($value as $candidate) {
            if (! self::isMap($candidate, $strict)) {
                return false;
            }
            $entries = self::mapEntries($candidate);
            if (! self::onlyKeys($entries, ['targetId', 'controlId', 'scope'], $allowed)
                || ! self::nonEmptyString($entries['targetId'])
                || ! self::nonEmptyString($entries['controlId'])
                || ! in_array($entries['scope'], ['global', 'component', 'variant', 'state'], true)) {
                return false;
            }
            if (! self::validOverrideScope($entries)) {
                return false;
            }
            if (! array_key_exists('value', $entries) && ! array_key_exists('darkValue', $entries)) {
                return false;
            }
            foreach (['value', 'darkValue'] as $key) {
                if (array_key_exists($key, $entries) && ! self::isPrimitive($entries[$key])) {
                    return false;
                }
            }
            if (array_key_exists('mode', $entries) && ! in_array($entries['mode'], ['light', 'dark'], true)) {
                return false;
            }
            $identity = implode("\0", [
                (string) $entries['targetId'], (string) $entries['controlId'], (string) $entries['scope'],
                (string) ($entries['componentId'] ?? ''), (string) ($entries['variantId'] ?? ''),
                (string) ($entries['stateId'] ?? ''),
            ]);
            if (isset($seen[$identity])) {
                return false;
            }
            $seen[$identity] = true;
        }

        return true;
    }

    /** @param array<string, mixed> $entries */
    private static function validOverrideScope(array $entries): bool
    {
        foreach (['componentId', 'variantId', 'stateId'] as $key) {
            if (array_key_exists($key, $entries) && ! self::nonEmptyString($entries[$key])) {
                return false;
            }
        }
        $hasComponent = array_key_exists('componentId', $entries);
        $hasVariant = array_key_exists('variantId', $entries);
        $hasState = array_key_exists('stateId', $entries);

        return match ($entries['scope'] ?? null) {
            'global' => ! $hasComponent && ! $hasVariant && ! $hasState,
            'component' => $hasComponent && ! $hasVariant && ! $hasState,
            'variant' => $hasComponent && $hasVariant && ! $hasState,
            'state' => $hasComponent && $hasVariant && $hasState,
            default => false,
        };
    }

    private static function validateRawOverrides(mixed $value, bool $strict): bool
    {
        if (! self::isList($value)) {
            return false;
        }
        $seen = [];
        foreach ($value as $candidate) {
            if (! self::isMap($candidate, $strict)) {
                return false;
            }
            $entries = self::mapEntries($candidate);
            if (! self::onlyKeys($entries, ['selector', 'properties'], ['selector', 'properties', 'darkProperties'])
                || ! self::isSafeRawSelector($entries['selector'])
                || ! self::isMap($entries['properties'], $strict)) {
                return false;
            }
            $selector = (string) $entries['selector'];
            if (isset($seen[$selector])) {
                return false;
            }
            $seen[$selector] = true;
            $propertyMaps = [$entries['properties']];
            if (array_key_exists('darkProperties', $entries)) {
                if (! self::isMap($entries['darkProperties'], $strict)) {
                    return false;
                }
                $propertyMaps[] = $entries['darkProperties'];
            }
            $count = 0;
            foreach ($propertyMaps as $map) {
                foreach (self::mapEntries($map) as $property => $propertyValue) {
                    $count++;
                    if (! in_array($property, self::RAWS, true) || ! self::isSafeRawPropertyValue($property, $propertyValue)) {
                        return false;
                    }
                }
            }
            if ($count === 0) {
                return false;
            }
        }

        return true;
    }

    private static function isSafeRawSelector(mixed $value): bool
    {
        if (! is_string($value)) {
            return false;
        }
        if (preg_match('/\.fi-ta-(?:header-cell|cell)-[^\s]+\.(?!fi-)/', $value) === 1) {
            return false;
        }
        $pseudo = '(?:hover|focus)';

        return preg_match('/^(?:\.fi-[A-Za-z0-9_-]+)(?:\.[A-Za-z0-9_-]+)*(?::'.$pseudo.')?(?:\s+\.fi-[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*(?::'.$pseudo.')?)*$/', $value) === 1
            || preg_match('/^\.fi-ta :is\(\.fi-ta-header-cell, \.fi-ta-cell\):nth-child\(([1-9]|[12]\d|3[0-2])\)$/', $value) === 1
            || preg_match('/^#[A-Za-z][A-Za-z0-9_-]{0,63}(?::'.$pseudo.')?$/', $value) === 1;
    }

    private static function isSafeRawPropertyValue(string $property, mixed $value): bool
    {
        if (! is_string($value) || $value === '' || strlen($value) > 300
            || preg_match('/[;{}<>]|\/\*|\*\/|url\s*\(|@(?:import|supports|media|layer|font-face)|expression\s*\(|javascript\s*:/i', $value) === 1) {
            return false;
        }
        if (in_array($property, [
            'color', 'background-color', 'border-color', 'border-top-color', 'border-right-color',
            'border-bottom-color', 'border-left-color',
        ], true)) {
            if (preg_match('/^(?:#[\da-f]{3,8}|(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\([^;{}()]+\)|transparent|var\(--(?:color-)?(?:primary|success|warning|danger|info|gray)(?:-(?:50|100|200|300|400|500|600|700|800|900|950))?\))$/i', $value) === 1) {
                return true;
            }
            if (preg_match('/^user\.(?:palette\.[a-z][a-z0-9-]{0,31}\.(?:50|100|200|300|400|500|600|700|800|900|950)|color\.[a-z][a-z0-9-]{0,31})$/', $value) === 1) {
                return true;
            }

            return preg_match('/^var\(--(?:ftb-palette-)?(?:primary|success|warning|danger|info|gray)-(?:50|100|200|300|400|500|600|700|800|900|950)\)$/', $value) === 1;
        }

        $length = '(?:0|(?:0|[1-9]\d{0,3})(?:\.\d+)?(?:px|rem|em|ex|ch|lh|rlh|vw|vh|vmin|vmax|%)?)';
        if (in_array($property, [
            'border-width', 'border-top-width', 'border-right-width', 'border-bottom-width',
            'border-left-width', 'border-radius', 'font-size', 'letter-spacing',
        ], true)) {
            return preg_match('/^'.$length.'$/i', $value) === 1;
        }
        if ($property === 'padding' || $property === 'margin') {
            return preg_match('/^'.$length.'(?:\s+'.$length.'){0,3}$/i', $value) === 1;
        }
        if ($property === 'box-shadow') {
            $shadowLength = '(?:0|-?\d+(?:\.\d+)?(?:px|rem|em))';

            return preg_match('/^(?:none|(?:inset\s+)?'.$shadowLength.'(?:\s+'.$shadowLength.'){1,3}(?:\s+(?:#[\da-f]{3,8}|rgba?\([^;{}()]+\)|transparent))?)$/i', trim($value)) === 1;
        }
        if ($property === 'opacity') {
            return preg_match('/^\d+(?:\.\d+)?$/', $value) === 1
                && (float) $value >= 0
                && (float) $value <= 1;
        }
        if ($property === 'font-family') {
            return preg_match('/^(?:[A-Za-z][A-Za-z0-9 _.-]{0,63})(?:\s*,\s*(?:[A-Za-z][A-Za-z0-9 _.-]{0,63}))*$/', $value) === 1;
        }
        if ($property === 'font-weight') {
            return preg_match('/^(?:normal|bold|(?:100|200|300|400|500|600|700|800|900))$/', $value) === 1;
        }
        if ($property === 'line-height') {
            return preg_match('/^(?:normal|(?:0|\d+(?:\.\d+)?)(?:px|rem|em|%)?)$/', $value) === 1;
        }
        if ($property === 'text-decoration') {
            return in_array($value, ['none', 'underline', 'overline', 'line-through'], true);
        }
        if (in_array($property, ['border-style', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style'], true)) {
            return in_array($value, ['none', 'solid', 'dashed', 'dotted', 'double'], true);
        }
        if ($property === 'text-align') {
            return in_array($value, ['left', 'right', 'center', 'justify', 'start', 'end'], true);
        }

        return in_array($value, ['normal', 'nowrap', 'pre', 'pre-wrap', 'pre-line', 'break-spaces'], true);
    }

    private static function validatePadding(mixed $value, bool $strict): bool
    {
        if (! self::isList($value)) {
            return false;
        }
        $seen = [];
        foreach ($value as $candidate) {
            if (! self::isMap($candidate, $strict)) {
                return false;
            }
            $entries = self::mapEntries($candidate);
            $scope = $entries['scope'] ?? null;
            $edges = $entries['edges'] ?? null;
            if (! is_string($scope) || ! self::isMap($edges, $strict) || ! self::validatePaddingContext($scope, $entries)) {
                return false;
            }
            $edgeEntries = self::mapEntries($edges);
            if ($edgeEntries === []) {
                return false;
            }
            foreach ($edgeEntries as $edge => $edgeValue) {
                if (! in_array($edge, self::PADDING_EDGES, true) || ! self::validPaddingValue($edgeValue)) {
                    return false;
                }
            }
            $identity = self::paddingIdentity($entries);
            if (isset($seen[$identity])) {
                return false;
            }
            $seen[$identity] = true;
        }

        return true;
    }

    /** @param array<string, mixed> $entries */
    private static function validatePaddingContext(string $scope, array $entries): bool
    {
        if ($scope === 'global') {
            return self::onlyKeys($entries, ['scope', 'edges']);
        }
        if ($scope === 'section') {
            return self::onlyKeys($entries, ['scope', 'sectionId', 'edges'])
                && is_string($entries['sectionId'] ?? null)
                && in_array($entries['sectionId'], ['buttons', 'forms', 'tables'], true);
        }
        if (! in_array($scope, ['component', 'variant', 'state'], true)) {
            return false;
        }
        $target = $entries['targetId'] ?? null;
        if (! is_string($target) || ! in_array($target, self::PADDING_TARGETS, true)) {
            return false;
        }
        if ($scope === 'component') {
            return self::onlyKeys($entries, ['scope', 'targetId', 'edges']);
        }
        if ($scope === 'variant') {
            return self::onlyKeys($entries, ['scope', 'targetId', 'variantId', 'edges'])
                && is_string($entries['variantId'] ?? null)
                && in_array($entries['variantId'], self::PADDING_VARIANTS[$target] ?? [], true);
        }
        if (! self::onlyKeys($entries, ['scope', 'targetId', 'variantId', 'stateId', 'edges'], ['scope', 'targetId', 'variantId', 'stateId', 'edges'])
            || ! is_string($entries['stateId'] ?? null)
            || ! in_array($entries['stateId'], self::PADDING_STATES[$target] ?? [], true)) {
            return false;
        }

        return ! array_key_exists('variantId', $entries)
            || (is_string($entries['variantId']) && in_array($entries['variantId'], self::PADDING_VARIANTS[$target] ?? [], true));
    }

    private static function validPaddingValue(mixed $value): bool
    {
        if ($value === 0 || $value === '0') {
            return true;
        }
        if (! is_string($value)
            || preg_match('/^(?:0|(?:0|[1-9]\d*)(?:\.\d+)?)(?:px|rem|em|ex|ch|lh|rlh|vw|vh|vmin|vmax|%)$/', $value) !== 1) {
            return false;
        }

        return self::isSafeRawPropertyValue('padding', $value);
    }

    /** @param array<string, mixed> $entries */
    private static function paddingIdentity(array $entries): string
    {
        return match ($entries['scope'] ?? null) {
            'global' => 'global',
            'section' => "section\0".(string) ($entries['sectionId'] ?? ''),
            'component' => "component\0".(string) ($entries['targetId'] ?? ''),
            'variant' => "variant\0".(string) ($entries['targetId'] ?? '')."\0".(string) ($entries['variantId'] ?? ''),
            default => "state\0".(string) ($entries['targetId'] ?? '')."\0".(string) ($entries['variantId'] ?? '')."\0".(string) ($entries['stateId'] ?? ''),
        };
    }

    private static function validateBorderEdges(mixed $value, bool $strict): bool
    {
        if (! self::isList($value)) {
            return false;
        }
        $allowed = ['targetId', 'controlId', 'edge', 'property', 'scope', 'componentId', 'variantId', 'stateId', 'value', 'darkValue'];
        $seen = [];
        foreach ($value as $candidate) {
            if (! self::isMap($candidate, $strict)) {
                return false;
            }
            $entries = self::mapEntries($candidate);
            if (! self::onlyKeys($entries, ['targetId', 'controlId', 'edge', 'property', 'scope'], $allowed)
                || ! is_string($entries['targetId'])
                || ! in_array($entries['targetId'], self::BORDER_TARGETS, true)
                || $entries['controlId'] !== 'border'
                || ! in_array($entries['edge'], self::PADDING_EDGES, true)
                || ! in_array($entries['property'], ['width', 'color', 'style'], true)
                || ! in_array($entries['scope'], ['global', 'component', 'variant', 'state'], true)
                || (! array_key_exists('value', $entries) && ! array_key_exists('darkValue', $entries))
                || ! self::validBorderScope($entries)) {
                return false;
            }
            foreach (['componentId', 'variantId', 'stateId'] as $key) {
                if (array_key_exists($key, $entries) && ! self::nonEmptyString($entries[$key])) {
                    return false;
                }
            }
            foreach (['value', 'darkValue'] as $key) {
                if (array_key_exists($key, $entries) && ! self::validBorderValue((string) $entries['property'], $entries[$key])) {
                    return false;
                }
            }
            $identity = implode("\0", [
                (string) $entries['targetId'], (string) $entries['edge'], (string) $entries['property'],
                (string) $entries['scope'], (string) ($entries['componentId'] ?? ''),
                (string) ($entries['variantId'] ?? ''), (string) ($entries['stateId'] ?? ''),
            ]);
            if (isset($seen[$identity])) {
                return false;
            }
            $seen[$identity] = true;
        }

        return true;
    }

    /** @param array<string, mixed> $entries */
    private static function validBorderScope(array $entries): bool
    {
        $target = (string) $entries['targetId'];
        $scope = $entries['scope'];
        if ($scope === 'global') {
            return ! array_key_exists('componentId', $entries)
                && ! array_key_exists('variantId', $entries)
                && ! array_key_exists('stateId', $entries);
        }
        if ($scope === 'component') {
            return ! array_key_exists('variantId', $entries)
                && ! array_key_exists('stateId', $entries)
                && ($entries['componentId'] ?? null) === 'form'
                && $target === 'form.product-name';
        }
        if ($scope === 'variant') {
            return false;
        }

        return ! array_key_exists('variantId', $entries)
            && in_array($entries['stateId'] ?? null, ['hover', 'focus'], true)
            && $target === 'form.product-name'
            && (! array_key_exists('componentId', $entries) || $entries['componentId'] === 'form');
    }

    private static function validBorderValue(string $property, mixed $value): bool
    {
        if ($property === 'width') {
            return self::isNumber($value) && (float) $value >= 0;
        }
        if ($property === 'style') {
            return is_string($value) && in_array($value, ['none', 'solid', 'dashed', 'dotted', 'double'], true);
        }

        return self::isSafeRawPropertyValue('border-color', $value);
    }

    private static function validateUniqueElementIds(mixed $value, bool $strict): bool
    {
        if (! self::isList($value) || count($value) > 100) {
            return false;
        }
        $ids = [];
        $identities = [];
        foreach ($value as $candidate) {
            if (! self::isMap($candidate, $strict)) {
                return false;
            }
            $entries = self::mapEntries($candidate);
            if (! self::onlyKeys($entries, ['id', 'sourceSelector', 'matchIndex'])
                || ! is_string($entries['id'])
                || preg_match('/^[A-Za-z][A-Za-z0-9_-]{0,63}$/', $entries['id']) !== 1
                || in_array($entries['id'], ['ftb-preview-bridge', 'ftb-managed-theme', 'ftb-inspector-style'], true)
                || ! is_string($entries['sourceSelector'])
                || preg_match('/^\.fi-[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*(?:\s+\.fi-[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*)*$/', $entries['sourceSelector']) !== 1
                || ! is_int($entries['matchIndex'])
                || $entries['matchIndex'] < 0
                || $entries['matchIndex'] > 999) {
                return false;
            }
            $identity = $entries['sourceSelector']."\0".$entries['matchIndex'];
            if (isset($ids[$entries['id']]) || isset($identities[$identity])) {
                return false;
            }
            $ids[$entries['id']] = true;
            $identities[$identity] = true;
        }

        return true;
    }

    /**
     * @param  list<mixed>  $rawOverrides
     * @param  list<mixed>  $uniqueAssignments
     */
    private static function validateRawUniqueReferences(array $rawOverrides, array $uniqueAssignments, bool $strict): bool
    {
        $assignedIds = [];
        foreach ($uniqueAssignments as $assignment) {
            if (! self::isMap($assignment, $strict)) {
                return false;
            }
            $assignedIds[(string) (self::mapEntries($assignment)['id'] ?? '')] = true;
        }
        foreach ($rawOverrides as $override) {
            if (! self::isMap($override, $strict)) {
                return false;
            }
            $selector = self::mapEntries($override)['selector'] ?? null;
            if (is_string($selector)
                && preg_match('/^#([A-Za-z][A-Za-z0-9_-]{0,63})(?::(?:hover|focus))?$/', $selector, $match) === 1
                && ! isset($assignedIds[$match[1]])) {
                return false;
            }
        }

        return true;
    }

    private static function validateModeLinks(mixed $value, mixed $tokens, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $seenTargets = [];
        foreach (self::mapEntries($value) as $key => $link) {
            if (strlen($key) > 2048 || ! self::isMap($link, $strict)) {
                return false;
            }
            $entries = self::mapEntries($link);
            if (! self::onlyKeys($entries, ['identity', 'value', 'linked'], ['identity', 'value', 'linked', 'target'])
                || ($entries['identity'] ?? null) !== $key
                || ($entries['linked'] ?? null) !== true
                || ! self::isPrimitive($entries['value'] ?? null)) {
                return false;
            }
            if (array_key_exists('target', $entries)) {
                $target = $entries['target'];
                $canonical = self::modeLinkTargetIdentity($target, $tokens, $strict);
                if ($canonical === null) {
                    return false;
                }
                $legacy = self::legacyModeLinkKey($target, $strict);
                if ($key !== $canonical && $key !== $legacy) {
                    return false;
                }
                if (isset($seenTargets[$canonical])) {
                    return false;
                }
                $seenTargets[$canonical] = true;
            } else {
                if (! self::validModeLinkIdentity($key, $tokens, $strict)) {
                    return false;
                }
            }
        }

        return true;
    }

    private static function validModeLinkIdentity(string $key, mixed $tokens, bool $strict): bool
    {
        $validPattern = preg_match('/^(?:foundation\.(?:surfaces|borders|text)\.[a-z-]+|user\.color\.[a-z][a-z0-9-]{0,31}|palette\.(?:primary|success|warning|danger|info|gray)\.(?:base|shade\.(?:50|100|200|300|400|500|600|700|800|900|950))|raw\|[^|]{1,160}\|[a-z-]+|semantic\|[a-z0-9.-]{1,120}|semantic-border\|[^|]{1,2000})$/', $key) === 1;
        if (! $validPattern) {
            return false;
        }
        if (str_starts_with($key, 'foundation.')) {
            return self::isKnownExplicitPath(substr($key, strlen('foundation.')).'.light');
        }
        if (str_starts_with($key, 'user.color.')) {
            return self::hasUserTokenReference($tokens, $key, $strict);
        }

        return true;
    }

    private static function modeLinkTargetIdentity(mixed $target, mixed $tokens, bool $strict): ?string
    {
        if (! self::isMap($target, $strict)) {
            return null;
        }
        $entries = self::mapEntries($target);
        $kind = $entries['kind'] ?? null;
        if (! is_string($kind)) {
            return null;
        }

        if ($kind === 'foundation') {
            if (! self::onlyKeys($entries, ['kind', 'path']) || ! is_string($entries['path'])) {
                return null;
            }
            $path = $entries['path'];
            if (! in_array($path, ['density', 'radius', 'borderWidth', 'shadow'], true)
                && preg_match('/^typography\.(?:body|heading|mono)$/', $path) !== 1
                && preg_match('/^spacing\.(?:0|px|0\.5|1|1\.5|2|3|4|6|8)$/', $path) !== 1
                && ! (preg_match('/^(?:surfaces|borders|text)\.[a-z-]+$/', $path) === 1 && self::isKnownExplicitPath($path.'.light'))) {
                return null;
            }

            return 'foundation.'.$path;
        }
        if ($kind === 'user-color') {
            if (! self::onlyKeys($entries, ['kind', 'name']) || ! is_string($entries['name'])
                || preg_match('/^[a-z][a-z0-9-]{0,31}$/', $entries['name']) !== 1) {
                return null;
            }

            return self::hasUserTokenReference($tokens, 'user.color.'.$entries['name'], $strict) ? 'user.color.'.$entries['name'] : null;
        }
        if ($kind === 'raw') {
            if (! self::onlyKeys($entries, ['kind', 'selector', 'property'])
                || ! self::isSafeRawSelector($entries['selector'])
                || ! is_string($entries['property'] ?? null)
                || ! in_array($entries['property'], self::RAWS, true)) {
                return null;
            }

            return 'target:'.self::canonicalObjectJson($target, $strict);
        }
        if ($kind === 'semantic') {
            $allowed = ['kind', 'targetId', 'controlId', 'scope', 'componentId', 'variantId', 'stateId'];
            if (! self::onlyKeys($entries, ['kind', 'targetId', 'controlId', 'scope'], $allowed)
                || ! self::nonEmptyString($entries['targetId'] ?? null)
                || ! self::nonEmptyString($entries['controlId'] ?? null)
                || ! in_array($entries['scope'] ?? null, ['global', 'component', 'variant', 'state'], true)
                || ! self::validSemanticTargetScope($entries)) {
                return null;
            }

            return 'target:'.self::canonicalObjectJson($target, $strict);
        }
        if ($kind === 'semantic-border') {
            $allowed = ['kind', 'targetId', 'edge', 'property', 'scope', 'componentId', 'variantId', 'stateId'];
            if (! self::onlyKeys($entries, ['kind', 'targetId', 'edge', 'property', 'scope'], $allowed)
                || ! is_string($entries['targetId'] ?? null)
                || ! in_array($entries['targetId'], self::BORDER_TARGETS, true)
                || ! in_array($entries['edge'] ?? null, self::PADDING_EDGES, true)
                || ! in_array($entries['property'] ?? null, ['width', 'color', 'style'], true)
                || ! in_array($entries['scope'] ?? null, ['global', 'component', 'variant', 'state'], true)
                || ! self::validSemanticBorderScope($entries)) {
                return null;
            }

            return 'semantic-border|'.self::canonicalObjectJson($target, $strict);
        }
        if ($kind === 'palette-base' || $kind === 'palette-shade') {
            $required = $kind === 'palette-base' ? ['kind', 'name'] : ['kind', 'name', 'shade'];
            if (! self::onlyKeys($entries, $required)
                || ! in_array($entries['name'] ?? null, self::PALETTES, true)
                || ($kind === 'palette-shade' && ! in_array($entries['shade'] ?? null, self::SHADES, true))) {
                return null;
            }

            return 'target:'.self::canonicalObjectJson($target, $strict);
        }
        if ($kind === 'user-palette-base' || $kind === 'user-palette-shade') {
            $required = $kind === 'user-palette-base' ? ['kind', 'name'] : ['kind', 'name', 'shade'];
            if (! self::onlyKeys($entries, $required)
                || ! is_string($entries['name'] ?? null)
                || preg_match('/^[a-z][a-z0-9-]{0,31}$/', $entries['name']) !== 1
                || ($kind === 'user-palette-shade' && ! in_array($entries['shade'] ?? null, self::SHADES, true))) {
                return null;
            }
            if (! self::isMap($tokens, $strict)
                || ! self::isMap(self::mapEntries($tokens)['palettes'] ?? null, $strict)
                || ! array_key_exists($entries['name'], self::mapEntries(self::mapEntries($tokens)['palettes']))) {
                return null;
            }

            return 'target:'.self::canonicalObjectJson($target, $strict);
        }

        return null;
    }

    /** @param array<string, mixed> $entries */
    private static function validSemanticTargetScope(array $entries): bool
    {
        foreach (['componentId', 'variantId', 'stateId'] as $key) {
            if (array_key_exists($key, $entries) && ! self::nonEmptyString($entries[$key])) {
                return false;
            }
        }
        $hasComponent = array_key_exists('componentId', $entries);
        $hasVariant = array_key_exists('variantId', $entries);
        $hasState = array_key_exists('stateId', $entries);

        return match ($entries['scope'] ?? null) {
            'global' => ! $hasComponent && ! $hasVariant && ! $hasState,
            'component' => $hasComponent && ! $hasVariant && ! $hasState,
            'variant' => $hasComponent && $hasVariant && ! $hasState,
            'state' => $hasComponent && $hasVariant && $hasState,
            default => false,
        };
    }

    /** @param array<string, mixed> $entries */
    private static function validSemanticBorderScope(array $entries): bool
    {
        $scope = $entries['scope'] ?? null;
        if ($scope === 'global') {
            return ! array_key_exists('componentId', $entries)
                && ! array_key_exists('variantId', $entries)
                && ! array_key_exists('stateId', $entries);
        }
        if ($scope === 'component') {
            return ($entries['targetId'] ?? null) === 'form.product-name'
                && ($entries['componentId'] ?? null) === 'form'
                && ! array_key_exists('variantId', $entries)
                && ! array_key_exists('stateId', $entries);
        }
        if ($scope === 'variant') {
            return false;
        }

        return ($entries['targetId'] ?? null) === 'form.product-name'
            && in_array($entries['stateId'] ?? null, ['hover', 'focus'], true)
            && ! array_key_exists('variantId', $entries)
            && (! array_key_exists('componentId', $entries) || $entries['componentId'] === 'form');
    }

    private static function legacyModeLinkKey(mixed $target, bool $strict): ?string
    {
        if (! self::isMap($target, $strict)) {
            return null;
        }
        $entries = self::mapEntries($target);
        $kind = $entries['kind'] ?? null;
        if ($kind === 'foundation' || $kind === 'user-color') {
            return null;
        }

        return 'target:'.self::preservingObjectJson($target, $strict);
    }

    private static function canonicalObjectJson(mixed $value, bool $strict): string
    {
        $normalized = self::sortObjectKeys($value, $strict);

        return json_encode($normalized, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }

    private static function preservingObjectJson(mixed $value, bool $strict): string
    {
        $normalized = self::preserveObjectShape($value, $strict);

        return json_encode($normalized, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }

    private static function sortObjectKeys(mixed $value, bool $strict): mixed
    {
        if (self::isMap($value, $strict)) {
            $entries = self::mapEntries($value);
            ksort($entries, SORT_STRING);
            $object = new stdClass;
            foreach ($entries as $key => $entry) {
                $object->{$key} = self::sortObjectKeys($entry, $strict);
            }

            return $object;
        }
        if (is_array($value)) {
            return array_map(fn (mixed $entry): mixed => self::sortObjectKeys($entry, $strict), $value);
        }

        return $value;
    }

    private static function preserveObjectShape(mixed $value, bool $strict): mixed
    {
        if (self::isMap($value, $strict)) {
            $object = new stdClass;
            foreach (self::mapEntries($value) as $key => $entry) {
                $object->{$key} = self::preserveObjectShape($entry, $strict);
            }

            return $object;
        }
        if (is_array($value)) {
            return array_map(fn (mixed $entry): mixed => self::preserveObjectShape($entry, $strict), $value);
        }

        return $value;
    }

    private static function validateLocks(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);
        if (! self::onlyKeys($entries, ['version', 'entries'])
            || $entries['version'] !== 1
            || ! self::isList($entries['entries'])
            || count($entries['entries']) > 4096) {
            return false;
        }
        $seen = [];
        foreach ($entries['entries'] as $candidate) {
            if (! self::isMap($candidate, $strict)) {
                return false;
            }
            $entry = self::mapEntries($candidate);
            if (! self::onlyKeys($entry, ['identity', 'mode', 'value', 'valueType', 'compatibility', 'source', 'integrity'])
                || ! is_string($entry['identity'])
                || ! self::isKnownLockIdentity($entry['identity'])
                || ! in_array($entry['mode'], ['light', 'dark', 'shared'], true)
                || ! in_array($entry['valueType'], ['color', 'string', 'number', 'boolean', 'composite'], true)
                || $entry['compatibility'] !== 'filament-5.9'
                || ! self::validateLockSource($entry['source'], $strict)
                || ! self::validateLockIntegrity($entry['integrity'], $strict)
                || ! self::compatibleLockValue($entry['value'], (string) $entry['valueType'], $strict)) {
                return false;
            }
            if (preg_match('/:(light|dark|shared)$/', $entry['identity'], $match) !== 1 || $match[1] !== $entry['mode']) {
                return false;
            }
            if (isset($seen[$entry['identity']])) {
                return false;
            }
            $seen[$entry['identity']] = true;
            $payload = $entry;
            unset($payload['integrity']);
            $canonical = self::canonicalJson($payload, $strict);
            $integrity = self::mapEntries($entry['integrity']);
            if ($canonical === null || ! hash_equals((string) $integrity['digest'], hash('sha256', $canonical))) {
                return false;
            }
        }

        return true;
    }

    private static function isKnownLockIdentity(string $identity): bool
    {
        if (preg_match('/^(foundation|theme)\.([^:]{1,200}):(light|dark|shared)$/', $identity, $match) !== 1) {
            return false;
        }
        $path = $match[2];
        if (str_contains($path, '..') || str_starts_with($path, '.') || str_ends_with($path, '.')
            || str_contains($path, 'explicitPaths') || str_contains($path, 'provenanceVersion')
            || $path === 'locks' || $path === 'schemaVersion') {
            return false;
        }
        if ($match[1] === 'foundation') {
            return preg_match('/^(?:surfaces\.(?:page|sidebar|topbar|card|elevated|input)|borders\.(?:default|strong)|text\.(?:primary|muted|disabled)|typography(?:\.(?:body|heading|mono))?|spacing\.[a-zA-Z0-9_.-]+|density|radius|borderWidth|shadow|palettes\.(?:primary|success|warning|danger|info|gray)\.(?:base|shades\.(?:50|100|200|300|400|500|600|700|800|900|950)|dark\.(?:base|shades\.(?:50|100|200|300|400|500|600|700|800|900|950)))|userTokens\.(?:colors|palettes)\.[a-zA-Z0-9_-]{1,64}.*)$/', $path) === 1;
        }

        return preg_match('/^(?:semantic\.[a-zA-Z0-9_.%~-]+|raw\.[a-f\d]{32}\.[a-z-]+|padding\.[a-zA-Z0-9_.%~-]+|border\.[a-zA-Z0-9_.%~-]+|overrides|rawOverrides|uniqueElementIds|padding|borderEdges|icons|branding|customCss)(?:\.[a-zA-Z0-9_.%~-]+)*$/', $path) === 1;
    }

    private static function validateLockSource(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);

        return self::onlyKeys($entries, ['kind', 'path'])
            && in_array($entries['kind'], ['explicit', 'inherited', 'generated', 'native', 'runtime'], true)
            && is_string($entries['path'])
            && preg_match('/^[a-zA-Z0-9_.%:~\-]{1,200}$/', $entries['path']) === 1;
    }

    private static function validateLockIntegrity(mixed $value, bool $strict): bool
    {
        if (! self::isMap($value, $strict)) {
            return false;
        }
        $entries = self::mapEntries($value);

        return self::onlyKeys($entries, ['algorithm', 'digest'])
            && $entries['algorithm'] === 'SHA-256'
            && is_string($entries['digest'])
            && preg_match('/^[a-f0-9]{64}$/', $entries['digest']) === 1;
    }

    private static function compatibleLockValue(mixed $value, string $valueType, bool $strict): bool
    {
        if ($valueType === 'color') {
            return self::isHexColor($value);
        }
        if ($valueType === 'string') {
            return $value === null || is_string($value);
        }
        if ($valueType === 'number') {
            return self::isNumber($value);
        }
        if ($valueType === 'boolean') {
            return is_bool($value);
        }

        return self::isJsonValue($value, $strict, 0);
    }

    private static function isJsonValue(mixed $value, bool $strict, int $depth): bool
    {
        if ($depth > 8) {
            return false;
        }
        if ($value === null || is_string($value) || is_bool($value) || self::isNumber($value)) {
            return true;
        }
        if (is_array($value)) {
            if (count($value) > 256) {
                return false;
            }
            foreach ($value as $entry) {
                if (! self::isJsonValue($entry, $strict, $depth + 1)) {
                    return false;
                }
            }

            return true;
        }
        if (self::isMap($value, $strict)) {
            $entries = self::mapEntries($value);
            if (count($entries) > 256) {
                return false;
            }
            foreach ($entries as $entry) {
                if (! self::isJsonValue($entry, $strict, $depth + 1)) {
                    return false;
                }
            }

            return true;
        }

        return false;
    }

    /** @param array<string, mixed> $payload */
    private static function canonicalJson(array $payload, bool $strict): ?string
    {
        try {
            $object = new stdClass;
            foreach ($payload as $key => $value) {
                $object->{$key} = $value;
            }

            return self::canonicalObjectJson($object, $strict);
        } catch (JsonException) {
            return null;
        }
    }
}
