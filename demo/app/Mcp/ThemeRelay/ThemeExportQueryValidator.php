<?php

declare(strict_types=1);

namespace App\Mcp\ThemeRelay;

use InvalidArgumentException;

final class ThemeExportQueryValidator
{
    /** @var list<string> */
    private const FORMATS = ['json', 'vanilla', 'tailwind', 'panel-provider-snippet', 'panel-provider-example', 'installation-guidance'];

    /**
     * @param  array<string, mixed>  $input
     * @return array{format: 'json'|'vanilla'|'tailwind'|'panel-provider-snippet'|'panel-provider-example'|'installation-guidance', strategy: 'minimal'|'fully-explicit', syntax: 'vanilla'|'tailwind'}
     */
    public static function validate(array $input): array
    {
        if (array_diff(array_keys($input), ['pairing_id', 'theme_id', 'format', 'strategy', 'syntax']) !== []
            || ! array_key_exists('pairing_id', $input) || ! array_key_exists('theme_id', $input)) {
            throw new InvalidArgumentException('invalid_export_options');
        }
        $format = array_key_exists('format', $input) ? $input['format'] : 'json';
        $syntax = array_key_exists('syntax', $input) ? $input['syntax'] : 'vanilla';
        $strategy = array_key_exists('strategy', $input) ? $input['strategy'] : 'minimal';
        if (! is_string($format) || ! in_array($format, self::FORMATS, true)
            || ! is_string($syntax) || ! in_array($syntax, ['vanilla', 'tailwind'], true)
            || ! is_string($strategy) || ! in_array($strategy, ['minimal', 'fully-explicit'], true)) {
            throw new InvalidArgumentException('invalid_export_options');
        }
        $hasSyntax = array_key_exists('syntax', $input);
        $hasStrategy = array_key_exists('strategy', $input);
        if (in_array($format, ['vanilla', 'tailwind'], true) && $hasSyntax) {
            throw new InvalidArgumentException('invalid_export_options');
        }
        if (in_array($format, ['json', 'panel-provider-snippet', 'panel-provider-example'], true) && ($hasSyntax || $hasStrategy)) {
            throw new InvalidArgumentException('invalid_export_options');
        }

        return ['format' => $format, 'strategy' => $strategy, 'syntax' => $syntax];
    }
}
