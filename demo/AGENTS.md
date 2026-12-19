# Laravel and Filament demo

- Start with [the panel boundary](../ARCHITECTURE.md#filament-resource-boundary). `app/Providers/Filament/AdminPanelProvider.php` registers `/demo/admin`, resources and the preview bridge. Keep public preview access separate from authenticated profile flows.
- For theme rendering, trace `resources/views/filament/preview-bridge.blade.php` alongside the builder registry and CSS exporter. Check the element that paints the result, native defaults, and inherited versus explicit dark values. See [text controls](../docs/theme-text-controls.md).
- For demo data, reuse `database/seeders/EcommerceDemoSeeder.php` and preserve deterministic showcase counts. Use `tests/Feature/Filament/` for resource and Livewire regressions.
- Run focused `php artisan test --filter=…` here. `composer test` includes Pint and PHPStan. Run preview journeys from the repository root against [Compose](../AGENTS.md); see [verification](../docs/verification/handoff.md).
