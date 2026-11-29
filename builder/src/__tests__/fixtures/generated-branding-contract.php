<?php

namespace Filament\Support\Enums {
    final class Width
    {
        public const FiveExtraLarge = '5xl';
    }
}

namespace {
    final class ConsumerPanel
    {
        /** @var array<int, array{name: string, arguments: array<int, mixed>}> */
        public array $calls = [];

        public function __call(string $name, array $arguments): static
        {
            $this->calls[] = ['name' => $name, 'arguments' => $arguments];
            return $this;
        }
    }

    // The test replaces this marker with the literal output from the TypeScript exporter.
    __GENERATED_EXPORT__

    echo json_encode($panel->calls, JSON_THROW_ON_ERROR), PHP_EOL;
}
