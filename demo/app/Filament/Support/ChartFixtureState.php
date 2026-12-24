<?php

namespace App\Filament\Support;

use Illuminate\Http\Request;

final class ChartFixtureState
{
    public const DEFAULT = 'default';

    public const EMPTY = 'empty';

    public const COLLAPSED = 'collapsed';

    public const FILTERED = 'filtered';

    public const POLLING = 'polling';

    /** @var list<string> */
    private const ALLOWED = [
        self::DEFAULT,
        self::EMPTY,
        self::COLLAPSED,
        self::FILTERED,
        self::POLLING,
    ];

    private function __construct(private readonly string $identifier) {}

    /** @return list<string> */
    public static function allowed(): array
    {
        return self::ALLOWED;
    }

    public static function fromRequest(Request $request): self
    {
        $requested = $request->query('state');

        return new self(is_string($requested) && in_array($requested, self::ALLOWED, true) ? $requested : self::DEFAULT);
    }

    public function value(): string
    {
        return $this->identifier;
    }

    public function is(string $identifier): bool
    {
        return $this->identifier === $identifier;
    }
}
