# Chart edit map

Start in `builder/src/registry/filament-chart-controls.json`. `npm run inventory:sync` updates the demo copy and the chart renderer catalogs (`filament-chart-variants.json`, `filament-chart-fixtures.json`). Check target membership in `theme-registry-catalog-showcases-components.ts`, `theme-text-inventory.ts` and `component-variant-catalog.ts`. A sparkline is non-text even when it exposes appearance controls.

Follow `ChartAppearancePanel.vue` → `use-chart-appearance-field.ts` → `use-theme-override-actions.ts` → `guardThemeMutation`. A single edit must not revalidate the state for every registry tuple. Run `npm run check:registry` before full units.

Compare `preview-chart-controls.blade.php` and `preview-bridge.blade.php` with `vanilla-css-export-semantic-overrides.ts`. For MCP check `theme-relay-discovery.ts`, `theme-relay-intent.ts`, `theme-relay-chart-intent.ts` and `LocalThemeTokenOperation.php`. Keep renderer-only series/type data out of CSS.

Series palettes and chart types use schema-11 `charts` state through `ChartRendererPanel.vue` → `ChartTypeControl.vue` / `ChartSeriesControls.vue` → `use-theme-chart-actions.ts` → `chart-theme-mutations.ts`. The preview bridge inlines `demo/resources/js/preview-chart-renderer.mjs`, sends `ftb:preview:charts` inventory, and applies the validated `chartProjection`. The demo chart keys live in `filament-chart-fixtures.json` and are rendered in fixture order; `AppearancePointChartWidget` supplies scatter/bubble shapes. Cover changes with `e2e/ftb-073-chart-series-variants.spec.ts` and `e2e/ftb-073-chart-mcp.spec.ts`.

For a delayed change inspect the Playwright attachment: requested value → computed property on the Alpine root → native options → rendered points. Use `refreshFtb056Auth` before `openNativeCharts(page)` for three non-polling chart headers. For morphs clone only the managed node. The dashboard polls and may replace client-injected host IDs. Test `demo/resources/js/preview-ownership.mjs` directly and confirm with `browser-unique-id` and `browser-chart-appearance`.
