<x-filament-panels::page>
    <form wire:submit="save" class="space-y-6 fi-ftb-product-schema-form">
        {{ $this->form }}

        <x-filament::button type="submit">
            Save fixture
        </x-filament::button>
    </form>
</x-filament-panels::page>
