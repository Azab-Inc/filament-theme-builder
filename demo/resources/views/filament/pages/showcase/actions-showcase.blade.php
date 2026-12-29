<x-filament-panels::page>
    <div class="space-y-6">
        <section aria-label="Action variants" class="grid gap-4 md:grid-cols-2">
            <x-filament::section>
                <x-slot name="heading">OrderActionsFixture</x-slot>
                <p class="text-sm text-gray-600 dark:text-gray-300">Native order actions cover primary, success, warning, info, gray, outline, icon-only, disabled, and loading presentations without changing seeded records.</p>
            </x-filament::section>
            <x-filament::section>
                <x-slot name="heading">ProductActionsFixture</x-slot>
                <p class="text-sm text-gray-600 dark:text-gray-300">Native product actions cover primary, danger, success, warning, info, gray, outline, icon-only, disabled, and loading presentations without changing seeded records.</p>
            </x-filament::section>
        </section>
        <x-filament::section aria-label="Named modal fixtures">
            <x-slot name="heading">DeleteProductConfirmationModal and OrderStatusModal</x-slot>
            <p class="text-sm text-gray-600 dark:text-gray-300">The native confirmation and form actions expose representative sizes, headers, descriptions, forms, footers, destructive confirmation, and Livewire loading semantics.</p>
        </x-filament::section>
        <x-filament::section aria-label="Modal footer slot fixtures">
            <x-slot name="heading">Modal footer slot text</x-slot>
            <div class="flex flex-wrap gap-2">
                <x-filament::modal id="footer-slot-primary">
                    <x-slot name="trigger">
                        <x-filament::button>Open primary footer</x-filament::button>
                    </x-slot>
                    <x-slot name="heading">Primary footer modal</x-slot>
                    <p>Primary modal body content.</p>
                    <x-slot name="footer">
                        <span>Primary footer slot text</span>
                    </x-slot>
                </x-filament::modal>
                <x-filament::modal id="footer-slot-secondary">
                    <x-slot name="trigger">
                        <x-filament::button color="gray">Open secondary footer</x-filament::button>
                    </x-slot>
                    <x-slot name="heading">Secondary footer modal</x-slot>
                    <p>Secondary modal body content.</p>
                    <x-slot name="footer">
                        <span>Secondary footer slot text</span>
                    </x-slot>
                </x-filament::modal>
            </div>
        </x-filament::section>
        <x-filament::section heading="Typography fixtures">
            <p>Body typography is rendered by this native page.</p>
            <p class="fi-section-header-description" data-foundation-muted>Muted text fixture</p>
            <h2>Heading typography is rendered by this native section.</h2>
            <div class="fi-section-header" data-foundation-section-header>
                <h3 class="fi-section-header-heading" data-foundation-heading>Native heading fixture</h3>
            </div>
            <code data-foundation-mono>MONO-FIXTURE-001</code>
        </x-filament::section>
        <x-filament::section heading="Palette fixtures">
            <div class="flex flex-wrap gap-2">
                @foreach (['primary', 'success', 'warning', 'danger', 'info', 'gray'] as $palette)
                    <x-filament::button :color="$palette" :class="'fi-color-'.$palette.' foundation-palette-'.$palette" :aria-label="$palette.' palette fixture'">
                        {{ ucfirst($palette) }} palette
                    </x-filament::button>
                @endforeach
            </div>
            <button type="button" class="fi-btn" data-foundation-disabled disabled>Disabled palette fixture</button>
        </x-filament::section>
        <x-filament::section aria-label="Support primitive fixtures" data-surface="SupportPrimitives">
            <x-slot name="heading">Support primitive fixtures</x-slot>
            <div class="space-y-4" data-support-fixtures>
                <div class="flex flex-wrap items-center gap-3">
                    <x-filament::avatar :src="asset('demo-images/demo-oak-chair.svg')" alt="Support fixture avatar" size="lg" />
                    <x-filament::avatar :src="asset('demo-images/demo-brass-lamp.svg')" alt="Square fixture avatar" size="sm" :circular="false" />
                    <x-filament::badge color="primary">Support badge</x-filament::badge>
                    <x-filament::badge color="success">Success badge</x-filament::badge>
                    <x-filament::badge disabled size="sm" color="gray" icon="heroicon-o-star">Unavailable badge</x-filament::badge>
                    <x-filament::badge color="info">
                        Removable badge
                        <x-slot name="deleteButton" label="Remove fixture badge" x-on:click="$el.closest('.fi-badge').hidden = true"></x-slot>
                    </x-filament::badge>
                    <x-filament::icon icon="heroicon-o-star" class="h-5 w-5" />
                    <x-filament::icon-button icon="heroicon-o-star" label="Support icon button" tooltip="Support tooltip fixture" data-support-tooltip-trigger />
                    <x-filament::link href="#">Support link</x-filament::link>
                    <x-filament::link tag="button" disabled size="sm" weight="bold" color="gray">Unavailable link</x-filament::link>
                    <x-filament::icon-button icon="heroicon-o-star" label="Unavailable icon" color="gray" size="sm" disabled />
                </div>
                <x-filament::breadcrumbs dir="ltr" :breadcrumbs="['#' => 'Showcase', 'Support']" />
                <x-filament::breadcrumbs dir="rtl" :breadcrumbs="['#' => 'Showcase', 'Support']" />
                <div class="flex flex-wrap items-center gap-3">
                    <x-filament::dropdown width="sm" max-height="8rem">
                        <x-slot name="trigger">
                            <x-filament::button color="gray" data-support-dropdown-trigger>Support dropdown</x-filament::button>
                        </x-slot>
                        <x-filament::dropdown.list>
                            <x-filament::dropdown.list.item>Dropdown fixture item</x-filament::dropdown.list.item>
                        </x-filament::dropdown.list>
                    </x-filament::dropdown>
                    <x-filament::loading-indicator class="h-5 w-5" />
                    <x-filament::loading-section height="2.5rem" />
                </div>
                @php
                    $supportPaginator = new \Illuminate\Pagination\LengthAwarePaginator(range(1, 12), 12, 5, 1, ['path' => '#']);
                @endphp
                <x-filament::pagination :paginator="$supportPaginator" />
            </div>
        </x-filament::section>
    </div>
</x-filament-panels::page>
