# Chart edit map

Start in `builder/src/registry/filament-chart-controls.json`. `npm run inventory:sync` updates the demo copy. Check target membership in `theme-registry-catalog-showcases-components.ts`, `theme-text-inventory.ts` and `component-variant-catalog.ts`. A sparkline is non-text even when it exposes appearance controls.

Follow `ChartAppearancePanel.vue` → `use-chart-appearance-field.ts` → `use-theme-override-actions.ts` → `guardThemeMutation`. A single edit must not revalidate the state for every registry tuple. Run `npm run check:registry` before full units.

Compare `preview-chart-controls.blade.php` and `preview-bridge.blade.php` with `vanilla-css-export-semantic-overrides.ts`. For MCP check `theme-relay-discovery.ts`, `theme-relay-intent.ts` and `LocalThemeTokenOperation.php`. Keep renderer-only series/type data out of CSS.

For a delayed change inspect the Playwright attachment: requested value → computed property on the Alpine root → native options → rendered points. Use `refreshFtb056Auth` before `openNativeCharts(page)` for two non-polling chart headers. For morphs clone only the managed node. The dashboard polls and may replace client-injected host IDs. Test `demo/resources/js/preview-ownership.mjs` directly and confirm with `browser-unique-id` and `browser-chart-appearance`.
