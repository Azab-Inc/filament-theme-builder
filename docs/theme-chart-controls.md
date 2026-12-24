# Chart edit map

Start in `builder/src/registry/filament-chart-controls.json`. `npm run inventory:sync` updates the demo copy and the chart renderer catalogs (`filament-chart-variants.json`, `filament-chart-fixtures.json`). Check target membership in `theme-registry-catalog-showcases-components.ts`, `theme-text-inventory.ts` and `component-variant-catalog.ts`. A sparkline is non-text even when it exposes appearance controls.

Follow `ChartAppearancePanel.vue` → `use-chart-appearance-field.ts` → `use-theme-override-actions.ts` → `guardThemeMutation`. A single edit must not revalidate the state for every registry tuple. Run `npm run check:registry` before full units.

Compare `preview-chart-controls.blade.php` and `preview-bridge.blade.php` with `vanilla-css-export-semantic-overrides.ts`. For MCP check `theme-relay-discovery.ts`, `theme-relay-intent.ts`, `theme-relay-chart-intent.ts` and `LocalThemeTokenOperation.php`. Keep renderer-only series/type data out of CSS.

Series palettes and chart types use schema-11 `charts` state through `ChartRendererPanel.vue` → `ChartTypeControl.vue` / `ChartSeriesControls.vue` → `use-theme-chart-actions.ts` → `chart-theme-mutations.ts`. The preview bridge inlines `demo/resources/js/preview-chart-renderer.mjs`, sends `ftb:preview:charts` inventory, and applies the validated `chartProjection`. The demo chart keys live in `filament-chart-fixtures.json` and are rendered in fixture order; `AppearancePointChartWidget` supplies scatter/bubble shapes. Cover changes with `e2e/ftb-073-chart-series-variants.spec.ts` and `e2e/ftb-073-chart-mcp.spec.ts`.

For a delayed change inspect the Playwright attachment: requested value → computed property on the Alpine root → native options → rendered points. Use `refreshFtb056Auth` before `openNativeCharts(page)` for three non-polling chart headers. For morphs clone only the managed node. The dashboard polls and may replace client-injected host IDs. Test `demo/resources/js/preview-ownership.mjs` directly and confirm with `browser-unique-id` and `browser-chart-appearance`.

## Demo chart fixture contract

`filament-chart-fixtures.json` is the bounded demo-only key map inlined by the preview bridge and mirrored from `builder/src/registry/filament-chart-fixtures.json` with `npm run inventory:sync`. Its schema is `contract: "ftb-demo-chart-fixtures@1"`, `schemaVersion: 1`, `pages` (allowlisted `/demo/admin` pathnames to chart-key arrays) and `charts` (key definitions with `label`, `type`, and `series` labels). The builder contract parser and the bridge renderer both reject unknown paths, malformed or unbounded key lists, more than 16 charts, more than 32 series, unknown types, or keys not declared in `charts`. Unknown or invalid paths return no keys and the renderer exposes only generic structured targets.

The key map is fixture-order metadata for the demo preview only. It is not inferred from DOM order in user applications and is not exposed through a user application API; applications integrate chart types and series palettes through the documented generated PHP/config contract instead of relying on this demo map.

`demo/app/Filament/Support/ChartFixtureCatalog.php` owns the deterministic fixture data and `ChartFixturesShowcase` (`/demo/admin/chart-fixtures-showcase`) renders every chart type in fixture-key order plus deterministic stats sparklines:

| Key | Type | Series | Deterministic points (labels `Mon`, `Tue`, `Wed`, `Thu`) |
| --- | --- | --- | --- |
| `fixture-line` | line | `Line value` | 4, 7, 5, 9 |
| `fixture-bar` | bar | `Bar plans`, `Bar actuals` | 3, 6, 4, 8 / 2, 5, 6, 7 |
| `fixture-pie` | pie | `Pie share` | 5, 3, 4, 2 |
| `fixture-doughnut` | doughnut | `Doughnut share` | 4, 6, 2, 5 |
| `fixture-polar-area` | polarArea | `Polar share` | 6, 2, 5, 3 |
| `fixture-radar` | radar | `Radar baseline`, `Radar measured` | 5, 4, 3, 6 / 4, 6, 5, 3 |
| `fixture-scatter` | scatter | `Scatter points` | `{x:1,y:2}`, `{x:2,y:4}`, `{x:3,y:3}`, `{x:4,y:6}` |
| `fixture-bubble` | bubble | `Bubble cohort A`, `Bubble cohort B` | `{x:1,y:2,r:5}`, `{x:2,y:4,r:7}`, `{x:3,y:3,r:4}`, `{x:4,y:6,r:6}` / `{x:1.5,y:3,r:6}`, `{x:2.5,y:5,r:8}`, `{x:3.5,y:4,r:5}`, `{x:4.5,y:7,r:7}` |

The fixture state query (`?state=`) is allowlisted to `default`, `empty`, `collapsed`, `filtered`, and `polling`; invalid values fall back to `default`. `empty` renders the native chart empty state and stats placeholders, `collapsed` enables the native section toggle, `filtered` exposes an `All points` / `First half` / `Second half` filter per chart, and `polling` uses a two-second `updateChartData` poll. All states are presentation-only, perform no database writes, and leave the production demo dashboard widgets unchanged. Stats sparkline fixtures use `[2,4,6,5,7,8,9]` and `[0,1,0,2,1,3,2]`.

## Structured chart Inspector targets

Selecting a chart canvas or sentinel inside `.fi-wi-chart-canvas-ctn` emits `targetScope: { kind: "chart-surface" }` with a bounded `chartTargets` list: `chart.surface`, `chart.axes.x`, `chart.axes.y`, `chart.legend`, `chart.tooltip`, and `chart.series.N` for discovered datasets when a demo fixture key is available. Targets are validated in `builder/src/utils/chart-inspector-targets.ts` (allowlisted IDs, chart-key pattern, series bounds, unique IDs, maximum 5 + 32 targets, safe labels) and are rejected unless the target scope is `chart-surface`. They are not DOM selectors; the Inspector states that canvas-drawn points, bars, and arcs are not individual DOM targets.

Selecting a structured target routes to the Components tab and focuses the matching control group: `chart.surface` → Surface, `chart.axes.x` / `chart.axes.y` → Axes, `chart.legend` → Legend, `chart.tooltip` → Tooltip, and `chart.series.N` → the matching chart key's series fieldset. Cover fixture, state, target, and routing changes with `e2e/ftb-074-chart-fixtures.spec.ts`, `builder/src/__tests__/chart-fixture-contract.spec.ts`, and `builder/src/__tests__/chart-inspector-targets.spec.ts`.
