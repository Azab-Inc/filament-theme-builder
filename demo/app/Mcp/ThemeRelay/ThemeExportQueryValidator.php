<?php

declare(strict_types=1);

namespace App\Mcp\ThemeRelay;

use InvalidArgumentException;

final class ThemeExportQueryValidator
{
    /**
     * @param  array<string, mixed>  $input
     * @return array{format: 'json'|'vanilla'|'tailwind', strategy: 'minimal'|'fully-explicit'}
     */
    public static function validate(array $input): array
    {
        if (array_diff(array_keys($input), ['pairing_id', 'theme_id', 'format', 'strategy']) !== []
            || ! array_key_exists('pairing_id', $input) || ! array_key_exists('theme_id', $input)) {
            throw new InvalidArgumentException('invalid_export_options');
        }
        $format = array_key_exists('format', $input) ? $input['format'] : 'json';
        $strategy = array_key_exists('strategy', $input) ? $input['strategy'] : 'minimal';
        if (! is_string($format) || ! in_array($format, ['json', 'vanilla', 'tailwind'], true)
            || ! is_string($strategy) || ! in_array($strategy, ['minimal', 'fully-explicit'], true)
            || ($format === 'json' && array_key_exists('strategy', $input))) {
            throw new InvalidArgumentException('invalid_export_options');
        }

        return ['format' => $format, 'strategy' => $strategy];
    }
}
