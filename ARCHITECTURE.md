# Architecture

This document describes the stable boundaries and concepts of Filament Theme
Builder. Step-by-step setup and contributor commands live in
[README.md](./README.md) and [CONTRIBUTING.md](./CONTRIBUTING.md); the
implementation contract remains [SPECS.md](./SPECS.md). Live hosted deployment
(FTB-035) and full Jenkins pipeline operation (FTB-034) remain separate
operational tickets.

## Sibling applications

The repository is one product made of two independent sibling applications:

- **Builder (`builder/`)** — Vue 3, Vite, Pinia, and npm. It owns the editor
  workspace, canonical theme state and history, registry-driven controls,
  Inspector, local-theme persistence, JSON/import/export flows, and the client
  side of the preview bridge.
- **Demo (`demo/`)** — Laravel 13, PHP 8.5, and Filament 5. It owns the real
  Filament admin panel at `/demo/admin`, deterministic showcase fixtures, the
  preview bridge, small `/api/*` endpoints, share storage, the scheduler, and
  optional analytics configuration.
- **Production runtime** — one origin serves the compiled builder at `/` (with
  `/theme/<id>` for shared themes), the Filament demo under `/demo/*`, and the
  Laravel API under `/api/*`. The applications stay independent in source and
  dependency trees while presenting one product in production; the builder
  embeds the real Filament panel through an iframe preview. See
  [README.md](./README.md) for local Compose and npm/Sail workflows.

The panel is public for previewing, while login remains available at
`/demo/admin/login`; profile pages still require the seeded demo user.

## Canonical theme state

Structured, versioned JSON is the single source of truth. CSS, Tailwind
`@apply` output, and PanelProvider configuration are projections of that state,
never separate editable sources of truth. Theme documents carry a
`schemaVersion` and migrate sequentially to the current schema; local themes,
JSON imports/exports, shares, and MCP input use the same representation.

The state model covers metadata, global foundations, independent light and dark
values, component/variant/state overrides, raw Inspector overrides, icons,
panel/runtime configuration, and custom CSS. Inheritance runs from global to
component to variant to state; children normally hold no value until explicitly
overridden, and reset removes the override so inheritance resumes. Presets are
ordinary theme state, and undo/redo operates on meaningful theme changes. Keep
light and dark mode values independent: editing one mode never overwrites the
other. The concrete models and migration/serialization seams are listed in
the [component edit map](#component-edit-map).

## Semantic theme-control registry

A version-aware registry maps semantic Filament concepts to the real selectors,
rendering mechanisms, states, variants, and controls that can affect them. Each
entry carries a stable semantic ID, label, family, selector set, variant/state
metadata, supported controls, compatibility metadata, and Inspector matching
information. Stable Filament semantic classes are preferred over structural
selectors, and canvas or renderer-backed targets use their real rendering
mechanism rather than invented DOM selectors.

The registry drives semantic editor controls, Inspector resolution, CSS
generation, coverage tracking, and compatibility work when Filament changes
markup. [COVERAGE.md](./COVERAGE.md) records the first-party visual coverage
manifest that the builder also exposes interactively. Extension rules are in
[CONTRIBUTING.md](./CONTRIBUTING.md#adding-theme-control-coverage); charts are
covered in [theme chart controls](./docs/theme-chart-controls.md), and text
controls use the [theme text controls checklist](./docs/theme-text-controls.md).

## Live preview bridge

The preview is the real Filament application in an iframe. Normal editing flows
without reloads, Laravel requests, or Vite rebuilds:

~~~text
Vue control
→ canonical theme state
→ generated preview CSS or runtime refresh request
→ postMessage (versioned protocol)
→ preview bridge in the demo
→ managed style element / controlled refresh
→ real Filament DOM
~~~

Origin validation is mandatory. The bridge also handles preview mode, Inspector
enable/disable and hover/select events, ready state, and runtime refresh
requests. Settings that require PHP or panel configuration are classified as
preview-emulatable, runtime-refresh-required, or export-only; the preview
emulates only what accurately represents Filament behavior, and export-only
settings are clearly marked. The builder import validator and the preview
validator are separate trust boundaries, and no confirmed theme operation or
MCP message can bypass them.

## Persistence and state lifecycle

- **Local themes** live in browser storage as an index plus per-theme canonical
  state and history records, with debounced autosave. The active-theme pointer
  is tab-scoped. Deletion is confirmed and undo/redo does not mutate unrelated
  saved themes.
- **JSON import/export** uses the canonical schema and sequential migrations.
  Invalid input fails safely without damaging the current theme.
- **Server-backed shares** live in a persistent `shares.sqlite` database
  mounted separately from disposable demo state (for example
  `/var/lib/shares/shares.sqlite` in the production Compose stack). A share
  stores a non-guessable public ID, canonical payload, timestamps, expiry, and
  privacy-preserving ownership metadata; the maximum theme payload is 256 KB.
- **Disposable demo state** — the demo SQLite database and uploads are
  rebuildable. A deterministic known-good snapshot is restored every ten
  minutes, and temporary uploads are cleaned up during reset. Shares are not
  part of that disposable state.
- **Local MCP relay state** is process-scoped temporary state gated by
  configuration; production relay/MCP parity follows the separate
  [production note](./docs/ai-operability/actual-client-verification.md#production-note)
  rather than development defaults.

## Deployment topology

Both Compose stacks serve the whole product from one origin:

- `compose.dev.yaml` runs Vite dev servers and a Caddy gateway for hot reload.
- `compose.prod.yaml` uses an image with prebuilt builder and demo assets (no
  runtime Node server). A one-shot `bootstrap` service initializes environment
  state and migrations; `demo` serves the production runtime with FrankenPHP's
  integrated Caddy and Laravel Octane workers; `scheduler` runs the demo reset,
  share-expiry cleanup, and upload cleanup tasks.
- Production persists share data in the `shares_db` volume while keeping demo
  database, uploads, framework storage, and logs in their own volumes. Optional
  Microsoft Clarity analytics is disabled unless an approved public project ID
  is forwarded through the deployment configuration; analytics consent is
  browser-only and no editor content is intentionally replayed.

The production runtime topology is implemented in the repository; a live hosted
deployment remains the separate [FTB-035](./TICKETS.md#ftb-035) work. The
deployment configuration map below lists where to change deployment-sensitive
settings and how to verify them.

## Deployment configuration map

| Change | Production | Development and verification |
| --- | --- | --- |
| Builder assets and `VITE_DEMO_URL` | `Dockerfile` compiles Vue at image build time. `demo/Caddyfile` serves `builder-dist` with an SPA fallback. Runtime PHP variables do not change compiled assets. | `docker/Caddyfile.dev` proxies the default route to builder Vite. Verify asset and API routing with `browser-smoke`. |
| Runtime public configuration | Both gateways route `/api/*` to Laravel. Forward deployment settings to bootstrap and runtime in `compose.prod.yaml`; read `env()` in config files. Return only validated public values through `demo/routes/api.php`. | Test env mapping in `demo/tests/Feature/AnalyticsConfigTest.php`, Compose forwarding in `scripts/compose-bootstrap.test.mjs`, and default-off behavior against the real gateway. |
| Filament and MCP | `/demo/*` serves the preview; `/local-theme/relay/*` is a separately gated, session-bound interface. | Keep visitor consent in the browser. No theme operation or MCP confirmation can grant analytics consent. |

### Optional analytics boundary

`GET /api/analytics-config` returns a public Clarity project ID or disabled state. After opt-in, `use-clarity-runtime.ts` creates an opaque sandbox with a fixed data document, no referrer and no same-origin access. Only `builder_open`, `export_open` and `inspector_toggle` are sent by the builder. Withdrawal destroys the frame; storage changes coordinate tabs. No editor replay is intended. DOM mask markers are defense in depth: custom CSS also exists in the same-origin preview's style sheet.

`browser-clarity` distinguishes marker checks from an intercepted script probing parent DOM, preview, storage, URLs and event arguments with synthetic sentinels. It does not certify external ingestion, browser-specific cookie policy, or vendor support for sandboxed execution. Before enabling hosted analytics, verify these with a dedicated test project, synthetic data and separate authorization. Keep the setting empty if unsupported.

## Demo domain and data flow

The e-commerce model is defined by the domain migrations in
`demo/database/migrations/` and Eloquent models in `demo/app/Models/`. The
primary aggregate paths are:

- Customers own addresses, orders, and reviews.
- Suppliers own products; products have variants, inventory, reviews, notes,
  categories, tags, and order items.
- Categories are self-referential and products connect to categories and tags
  through pivots.
- Orders belong to customers, addresses, and optional discounts; they contain
  order items, payments, shipments, status history, and polymorphic notes.
- Payments contain refunds. Notes use the `noteable` polymorphic relation.

`DatabaseSeeder` composes `UserSeeder` and `EcommerceDemoSeeder`. The demo
seeder uses stable business keys (`DEMO-CHAIR-001`, `DEMO-ORDER-1001`, etc.), a
fixed reference date, and `updateOrCreate`/`sync` so repeated seeding remains
disposable and idempotent. It is not production data.

Schema, relationship, and seed contracts are executable in
`demo/tests/Feature/Domain/`.

## Filament resource boundary

`AdminPanelProvider` owns the `demo/admin` panel, navigation discovery, preview
bridge render hook, authentication middleware, and panel-level colors. Each of
the 17 domain entities has its own Filament resource under
`demo/app/Filament/Resources/`, with separate schema, table, page, and
infolist concerns where needed. Entity resources are the core CRUD surface:
list, create, edit, and view routes are not replaced by relationship UI.

Relationship UI is supplemental. Customer and Product edit pages expose the
representative Relation Managers. The nested Order Items resource is scoped to
an Order and owns full-page related list/create/edit/view routes. Attach/detach
and associate/dissociate actions mutate pivots or foreign keys without deleting
the parent records.

The boundary is verified by the Laravel Livewire tests in
`demo/tests/Feature/Filament/Resources/` and public browser flows in
`e2e/demo-panel.spec.ts`. The builder/demo iframe and origin allowlist are
covered by `e2e/smoke.spec.ts`.

## Acceptance contract

The source-of-truth implementation requirements remain in
[`SPECS.md`](./SPECS.md), especially §§14–15. Milestone status and evidence
links are maintained in [`TICKETS.md`](./TICKETS.md). Demo upload safety and
ten-minute reset are implemented under FTB-027/FTB-028 and covered by the demo
tests; hosted deployment and live Jenkins operation remain separate tickets.

## Verification and local MCP navigation

For chart controls, rendering delays, or DOM ownership fixtures, follow the [chart edit map](docs/theme-chart-controls.md).

### Component edit map

**New registry family:** wire the catalog and selector ownership, classify text in `theme-text-inventory.ts`, and represent unsupported padding explicitly in `filament-padding-targets.json` (`npm run padding:sync`). Check native roots with `node scripts/component-inventory-sync.mjs --check --provenance`. Trace the painted element through the preview bridge, vanilla/Tailwind exports, Inspector, and paired token discovery. Exercise both modes and affected states on deterministic fixtures. Keep unproven rows partial. Promote through `coverage-checkpoint.json` only with independent executed browser assertions; sync `COVERAGE.md` and run `npm run check:registry`.

| Change | Start here | Check the consumer |
| --- | --- | --- |
| Component metadata, aliases or states | `builder/src/registry/filament-component-variants.json`, `component-variant-catalog.ts` | `component-capability-validation.ts`, `npm run inventory:check` |
| Inheritance and reset | `builder/src/composables/use-theme-override-actions.ts`, `builder/src/utils/theme-resolver.ts` | `theme-validation-helpers.ts`, `resolve-request-validation.ts`, schema-10 round trips |
| Editor selection | `builder/src/components/ComponentVariantEditor.vue`, `builder/src/composables/use-component-variant-editor.ts` | `EditorSections.vue` owns remounts; check selection across mode switches |
| Projection or matching | `demo/resources/views/filament/preview-bridge.blade.php`, `builder/src/utils/inspector-protocol.ts` | `vanilla-css-export-semantic-overrides.ts`, `component-variant-projection-parity.spec.ts` |
| MCP | `builder/src/utils/theme-relay-{discovery,read,intent}.ts` | `e2e/ftb-071-component-variants.spec.ts`, `e2e/support/actual-ai-scenario.ts`; real model runs require separate authorization |
| CSS export syntax/strategy | `builder/src/utils/theme-css-export.ts`, `fully-explicit-theme-export.ts`, `tailwind-css-export.ts` | `ThemeExportOptionsControls.vue`, `use-builder-exports.ts`, PHP `LocalThemeExport`; [contract and verification](docs/verification/ftb-025.md) |
| Verification recovery | [Handoff](docs/verification/handoff.md#scoped-handoff) | `npm run verify:status`, then inspect the named log before resuming |

Use the Actions showcase at `/demo/admin/actions-showcase` with `e2e/support/ftb-056-text-fixture.ts`. Keep the catalog source in the builder and regenerate the preview copy with `npm run inventory:sync`.

- **Browser specs:** register each spec in `browserCommands()` in `scripts/verification-checkpoint.mjs`. `npm run check:e2e-wiring` lists tests for each filtered spec to catch stale `--grep` patterns. Check that the selected titles include your journey; a nonempty subset may omit it.
- **Desktop sidebar:** use `desktopPreview(page)` after authentication and builder setup. `reloadPreview(frame)` waits for that frame's navigation and theme injection. Assert the expected projected values afterward. See `e2e/support/desktop-preview.ts` and `e2e/support/ftb-056-text-fixture.ts`.
- **Toolbar and timeouts:** use `openToolbarMenu` and `openHandoff` from `e2e/support/toolbar.ts`. Open the disclosure before selecting actions. `e2e/support/verification-timeouts.ts` defines journey budgets; a spec's `test.setTimeout` overrides the CLI default.

- **Theme model:** builder domain models live under `builder/src/models/`; schema
  migrations and serialization are centralized in
  `builder/src/utils/theme-import-migrations.ts` and
  `builder/src/utils/theme-serialization.ts`.
- **Bridge:** `builder/` owns the editor and iframe preview bridge; the demo
  adapter is `demo/resources/views/filament/preview-bridge.blade.php`, while
  browser checks live under `e2e/` and use the existing Playwright clients.
- **Editor navigation:** FTB-050 and FTB-032 share the independent expected
  navigation fixture at `e2e/support/editor-navigation-fixture.ts`. It owns the
  order, labels, keyboard endpoints, and tab/tabpanel ARIA assertions without
  coupling either feature's browser flow to the other.
- **MCP theme dataflow:** local MCP tools enter through `demo/app/Mcp/`, validate
  pairing/session/operation inputs, and hand canonical theme documents to the
  builder relay. The builder import validator and the iframe preview validator
  are deliberately separate trust boundaries: both must accept the same safe
  contract, but neither validator is evidence that the other rendered or saved
  the candidate. Confirmed imports persist in the active theme store; the
  iframe receives a validated projection and reports preview status separately.
- **Relay:** `demo/config/local-theme-relay.php` gates the local relay, while
  `demo/app/Mcp/` owns the stdio operation boundary and process-scoped state.

Run normal verification with `npm run verify:local`. To reuse only successful
checks whose argv, cwd, effective-environment hash, runtime identity, and output
artifact still match, run `npm run verify:local -- --resume`;
browser checks are conservatively rerun because endpoint/runtime state is
external to source fingerprints. `npm run verify:local -- check` rejects incomplete, stale, tampered,
or missing-artifact evidence. Secret environment values are hashed and never
persisted.
Use the same invocation environment for recording, checking and resuming. Switching
between npm and direct Node execution can change effective npm configuration and
conservatively invalidate reuse.

Reviewer acceptance and handoff criteria for this verification path are kept in
[`docs/verification/ftb-183-reviewer-handoff.md`](./docs/verification/ftb-183-reviewer-handoff.md).

For a formal handoff run `npm run verify:handoff -- --stage A|B|C`. The wrapper
resolves the shared verifier (default `~/.config/opencode/bin/verify-handoff.mjs`)
and this repository's checkpoint/checker defaults, then forwards the stage. It
does not replace the shared verifier; see `docs/verification/handoff.md` for the
criterion-to-assertion mapping template and current-versus-historical evidence
rules.

- **Runtime diagnostics:** `scripts/runtime-diagnostics.mjs` is a read-only host
  CLI that discovers repository Compose containers from Docker labels and reports
  services, published endpoints, health, worker flags, and relay enablement
  without dumping environment values. It must run on the host with Docker access;
  application images may not include the Docker CLI or a `ps` utility. See
  [`docs/verification/runtime-diagnostics.md`](./docs/verification/runtime-diagnostics.md).
- **Branding preview payload:** `scripts/branding-preview-payload.mjs` builds a
  validated complete `ftb_branding` payload from the builder's authoritative
  defaults and validation, and reports invalid input separately from default
  fallback. See
  [`docs/verification/branding-preview-payload.md`](./docs/verification/branding-preview-payload.md).
- **Production relay note:** Production relay and MCP parity follow the
  authoritative production note in
  [`docs/ai-operability/actual-client-verification.md#production-note`](./docs/ai-operability/actual-client-verification.md#production-note).
  Do not infer production relay enablement from development defaults.
