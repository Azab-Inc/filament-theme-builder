# Demo showcase capability inventory

This inventory describes the implemented capability contract. A status of `not available` is intentional: do not imply MCP support. Each row records capability, surface, operation class, authorization, confirmation, and MCP tool/status.

The official demo is research inspiration only; the showcase has independent
identity, branding, content, and presentation. Showcase/dashboard reads remain
read-only. Forced visual states are presentation-only, in-memory controls and
must never alter demo records.

Showcase navigation, global search, breadcrumbs, tabs, profile/auth controls,
and the controlled tenant presentation are read-only or presentation-only
surfaces. No tenant persistence or tenant membership is used by these surfaces.
No MCP mutation tool is needed for read-only or presentation-only surfaces;
there is no domain mutation to expose or authorize.

| Capability | Surface | Operation | Authorization | Confirmation | MCP tool/status |
| --- | --- | --- | --- | --- | --- |
| `phase-1` | `DemoShowcaseDashboard`, `ResourceIconSet`, `RepresentativeBadgeSet` | read-only | Public dashboard policy; no authenticated identity required | None | No MCP read tool; not available |
| `dashboard.stats` | `CommerceStatsOverviewWidget` | read-only | Public dashboard policy; no authenticated identity required | None | No MCP read tool; not available |
| `dashboard.revenue-orders-chart` | `RevenueOrdersChartWidget` | read-only | Public dashboard policy; no authenticated identity required | None | No MCP read tool; not available |
| `dashboard.recent-orders` | `RecentOrdersWidget` | read-only | Public dashboard policy; no authenticated identity required | None | No MCP read tool; not available |
| `dashboard.low-stock` | `LowStockWidget` | read-only | Public dashboard policy; no authenticated identity required | None | No MCP read tool; not available |
| `showcase.forms` | `ShowcaseFormsPage`: `ProductEditorForm`, `CustomerContactForm`, `OrderStatusForm` | read-only | Public showcase policy; fixture-only values | None | No MCP tool; not available |
| `showcase.anonymous-uploads` | `/demo/admin/anonymous-upload` (`AnonymousUploadShowcase`) | mutation | Public authorization is intentionally allowlisted for this demo fixture; `TemporaryUploadStorage` enforces MIME, extension, per-session quota, global quota, purge, and private storage | Explicit user action; UI-only file mutation remains bounded by the existing server-side storage boundary | No MCP mutation tool; not available |
| `showcase.anonymous-uploads.mcp-preview` | Laravel Boost `showcase_anonymous_upload_preview` | read-only | Authenticated MCP caller identity is the owner; owner overrides and anonymous MCP calls are rejected; preview delegates to `TemporaryUploadStorage` | None | No MCP tool for binary mutation; metadata preview available. A `commit` request requires the opaque five-minute confirmation token, but confirmed binary commit is explicitly refused because safe binary input is unavailable; not available for mutation |
| `showcase.tables` | `/demo/admin/tables-showcase` (`TablesShowcase`): `ProductsTableFixture`, `OrdersTableFixture`, `InventoryTableFixture` | read-only | Public panel visibility applies to public fixture/read surfaces; existing panel authorization governs any protected resource | None | No MCP read tool; not available |
| `showcase.tables.read-commerce` | Planned commerce table record view | read-only | Public panel visibility applies to public reads; existing panel authorization governs protected reads; no tenant scope is implied by this inventory | None | No MCP read tool; not available |
| `showcase.tables.change-commerce-status` | Planned status-change action sample | mutation | If enabled, existing panel authorization and server-side validation must use the applicable resource/domain service and model path | Explicit confirmation before applying status change | No MCP mutation tool; not available |
| `commerce.orders.mark-fulfilled` | `Orders\Pages\ViewOrder`: `markFulfilled` | mutation | Authenticated demo panel user; `OrderWorkflow` revalidates authorization and permits only paid → shipped (or safe shipped retry) | Explicit confirmation before applying status transition | No MCP mutation tool; not available |
| `showcase.infolists` | `ShowcaseInfolistsPage`: `OrderDetailsInfolist`, `CustomerProfileInfolist`, `ProductDetailsInfolist` | read-only | Public showcase policy; seeded records only | None | No MCP tool; not available |
| `showcase.actions` | `ShowcaseActionsPage`: `OrderActionsFixture`, `ProductActionsFixture`, `DeleteProductConfirmationModal`, `OrderStatusModal` | presentation-only | No domain mutation; simulated/in-memory fixture only | No confirmation for visual simulation | No MCP mutation tool; not available |
| `showcase.notifications` | `OrderStatusNotification`, `InventoryWarningNotification`, `ActionFailureNotification` | presentation-only | No domain mutation; fixed message payloads | None | No MCP mutation tool; not available |
| `showcase.navigation` | `ShowcaseIndexPage`, `ShowcaseSidebarNavigation`, `GlobalSearchSurface`, `ProfileMenuSurface`, `LoginSurface`, `TenantSwitcherSurface` | presentation-only | Existing panel authentication/authorization governs real profile and tenant resources; showcase-only states are synthetic | None | No MCP mutation tool; not available |
| `showcase.navigation.authenticated-controls` | Global search, breadcrumbs, tabs, profile menu, login/authentication controls | read-only | Existing panel authentication/authorization; public Showcase index remains explicitly allowlisted | None | No MCP read tool; not available |
| `showcase.navigation.tenant-presentation` | Controlled tenant presentation on `ShowcaseIndexPage` | presentation-only | No domain tenant model, membership, session, or persistence is used | None | No MCP mutation tool; not available |
| `showcase.states` | `/demo/admin/states-showcase` (`ShowcaseStateControls`, `ShowcaseState`) and named state surfaces | presentation-only | Request-scoped allowlisted in-memory state; no domain data access or mutation | None | No MCP mutation tool; not available |
| `panel.icons` | `IconPackConfiguration`, `SemanticResourceIconOverrides`, `IconConfiguration` | mutation | Local builder theme state; deployment/runtime configuration remains under project-owner control | No server commit; explicit user action for local edit/export | No MCP tool; not available |
| `panel.branding` | `PanelBrandingSettings`, PanelProvider/runtime configuration | mutation | Local builder theme state; deployment/runtime configuration remains under project-owner control | Explicit user action before export/application; controlled reload where required | No MCP tool; not available |
| `panel.branding.top-navigation` | Foundations top-navigation tri-state control and PanelProvider projection | mutation | Paired browser-local session; builder theme state, authorization, schema-9 provenance, and the existing typed theme-intent validation remain authoritative | Browser preview plus explicit confirmation; reset and apply revalidate the current revision | MCP: `local_theme_token_operation` discovery/read/preview/set/reset for `panel-branding.topNavigation`; actual stdio-client production-flow evidence is limited to FTB-088 and its schema-9 provenance assertions. No broader branding MCP coverage is claimed |
| `panel.branding.topbar` | Panel/runtime Filament host topbar tri-state control and portable PanelProvider projection | mutation | Paired browser-local session authorization; strict boolean/inherited validation and the current typed theme-intent boundary remain authoritative | Browser preview plus explicit confirmation; reset and apply revalidate the current revision | MCP: `local_theme_token_operation` discovery/read/preview/set/reset for `panel-branding.topbar`; stdio JSON-RPC client discovery, authorization, invalid-value rejection, confirmation, read, set, and reset evidence in `e2e/ftb-055-topbar-mcp.spec.ts`; actual AI-client verification follows `docs/ai-operability/actual-client-verification.md` |
| `panel.branding.upload` | `POST /api/branding-assets` | mutation | Public preview upload boundary; project-owner authorization is bounded by `TemporaryUploadStorage`, which enforces image MIME/extension, size, per-session quota, global quota, private storage, and 24-hour purge | Explicit user action; no automatic application to a project | No MCP mutation tool for binary upload; not available |
| `panel.branding.asset-read` | `GET /api/branding-assets/{reference}` | read-only | Public preview asset read uses an opaque validated temporary reference; missing/unsafe references return 404 | None | No MCP read tool; not available |
| `preview.inspector` | Builder Inspector over the read-only/UI-only Filament preview iframe; generic table container/header/body/row, chart canvas-container, parent `.fi-*` surface chooser, and reusable physical table columns 1–32 (including selection/action columns) | read-only | Public preview; builder validates the exact preview origin and iframe source; the bridge returns DOM evidence and owns temporary/persistent outlines only; field-specific/dynamic table classes are filtered, scopes are positional and reusable across matching tables, classless targets remain the exact picked element with parent selection only through the explicit chooser (no silent closest fallback), canvas-drawn text is not an editable DOM target, and highlight groups are capped; theme changes remain on existing validated builder paths | None | No MCP read tool; not available |
| `preview.raw-inspector` | Builder Advanced Inspector raw visual overrides, including all 12 physical border edge properties (top/right/bottom/left × color/width/style), all-sides/individual-side editing, per-value light/dark links, state selectors, reset/history, JSON persistence, and vanilla CSS export parity | mutation | Local builder theme state only; raw selectors, properties, and values are validated by typed allowlists and the iframe bridge revalidates the same contract; raw border edits are atomic across selected sides, explicit zero/none values are preserved, linked raw reset clears both modes and the link, and ring-backed semantic selectors use the shared focus-excluding replacement projection while preserving native focus rings/shadows | Explicit user action in the builder; no server commit | MCP: `local_theme_token_operation` raw target path; actual stdio discovery, unsafe/unauthorized rejection, confirmed apply, stale rejection, preview and export coverage in FTB-085/086 browser suites |
| `builder.color-input-methods` | `ColorField`, Custom picker, local Tailwind 4.3.3 palette popover (FTB-051/061), and named user-token references | mutation | Paired browser-local session; local builder theme state and shared color validators remain authoritative; transparent is an explicit color value, not reset/inheritance | UI selection is explicit; MCP applies require paired browser confirmation and apply-time revision revalidation | MCP: `local_theme_token_operation` discovery/read/preview/set/reset through the existing authenticated relay; transparent values use the same typed target validation and history/export path; tested in FTB-061 focused stdio AI-client flow |
| `builder.local-themes.list` | Pinia/local-theme store and `LocalThemeManager` | read-only | Paired browser-local session; no server theme identity | None | MCP: `local_theme_list`; tested in FTB-022 Task 9 |
| `builder.value-padlocks` | Schema-10 lock inventory, effective-value snapshots, shared mutation guard and reusable left-side controls | discovery/read; mutation (confirmed lock/unlock/multi-value apply) | Paired browser-local session; builder theme state and the same canonical validation/materialization/guard as UI remain authoritative; unresolved targets are discoverable but refuse lock, and unsafe selectors/CSS/paths cannot be submitted | Explicit browser preview/confirmation with apply-time authorization, revision, resolution, compatibility and lock rechecks; current locks win and skipped values are reported | MCP: `local_theme_lock_inventory`, `local_theme_lock_read`, `local_theme_lock_preview`, `local_theme_lock_apply`; actual stdio tools/list, authorization/wrong-client denial, preview/confirm/cancel, lock/unlock/partial apply, stale/unsafe rejection in `e2e/ftb-052-lock-mcp.spec.ts`. [FTB-052 evidence](../verification/ftb-052.md), local `3dcbbda`, not pushed. No demo administration or binary asset-upload capability. |
| `builder.local-themes.export` | Canonical schema-7 export service and local-theme store; schemas 1–6 remain import-compatible and migrate to 7 | read-only | Paired browser-local session; theme membership revalidated | None | MCP: `local_theme_export`; one-shot schema-7 result consumed by owning MCP process; tested in FTB-022 Task 9 |
| `builder.local-themes.import-preview` | Bounded versioned import accepting schema 1–7, migration 1–6 to target schema 7, and preview service | read-only | Paired browser-local session; browser session binding; source and target versions are validated | Browser preview required; preview alone never mutates | MCP: `local_theme_import_preview`; tested in FTB-022 Task 9 |
| `builder.local-themes.import-apply` | Fresh-theme creation through Pinia/local persistence | mutation | Paired browser-local session plus apply-time authorization/revalidation | Explicit browser confirmation; no MCP apply/bypass tool | MCP: browser confirmation bridge, `local_theme_operation_status` (and import-only `local_theme_import_status`); tested in FTB-022 Task 9 |
| `builder.local-themes.pairing` | Browser pairing UI and temporary relay session | mutation | Paired browser-local session; browser owner approves one local MCP process; client label is not identity | Explicit browser pairing approval; browser revoke/disconnect | MCP: `local_theme_pair`, `local_theme_disconnect`; tested in FTB-022 Task 9 |
| `builder.named-tokens-and-mode-links` | Named colors, custom palettes, semantic/raw Inspector targets, and per-value light/dark mode links | mutation | Paired browser-local session; builder theme state is authoritative; the MCP server forwards a bounded intent envelope and the browser runs the same typed target validators/domain actions as the UI | Browser preview plus revision-bound apply grant; no anonymous or direct server mutation | MCP: `local_theme_token_operation`; tested in FTB-058; discovery/read use the canonical export boundary, mutations use `filament-theme-intent.json` through the existing import preview/status flow |
| `builder.semantic-border-edges` | Verified semantic border targets (`table.header`, `table.container`, `form.product-name`, `surface.section`, `surface.card`) with physical edge width/color/style, inherited light/dark values, provenance, reset/history, preview and export projection | mutation | Paired browser-local session; target catalog, edge/property/value validation, resolver and canonical projection remain authoritative; ring-backed targets suppress only their decorative base ring | Browser preview plus revision-bound apply grant; unauthorized, malformed and stale operations are rejected without partial mutation | MCP: `local_theme_token_operation` discovery/read/preview/set/reset through the existing authenticated relay; actual stdio-client discovery, unauthorized rejection, preview and confirmed apply tested in FTB-085 |
| `builder.foundation-density` | Shared compact/default/spacious density presets, canonical spacing projection, reset/history, persistence/export, and Products/Orders/Inventory table geometry | mutation; read-only export | Paired browser-local session and authorization; density is a finite shared foundation value and is not a mode-link target; canonical `setDensity`/`resetFoundation` actions remain authoritative | Browser preview and explicit confirmation for set/reset; cancellation and stale revision rejection leave density unchanged | MCP: `local_theme_token_operation` discovery/read/preview/set/reset; discovery advertises `foundation_targets` with `scope: shared`, finite values, and per-target actions `read|preview|set|reset`; link/unlink/create/update/remove are not allowed for density. Actual stdio-client coverage in FTB-012 includes unauthorized denial, invalid action/value/target rejection, cancellation, stale rejection, export/read, reload persistence, undo/redo, and three-table/native geometry parity |
| `builder.padding-hierarchy` | Verified sparse hierarchical padding targets and per-edge inheritance for Forms, Tables, and Buttons | discovery/read-only (`local_padding_discover`, `local_padding_read`); preview/mutation (`local_padding_preview`, `local_padding_set`, `local_padding_reset`) | Paired browser-local session; the packaged target catalog, padding validator, canonical resolver/provenance read, history, and projection remain authoritative; selectors are never accepted from the MCP caller | Discovery/read are browser-mediated and non-mutating; preview/set/reset require the existing browser preview and revision-bound apply grant; unauthorized requests are rejected before staging | MCP tools are registered and server/schema/typed-intent tests pass. Actual stdio discovery, preview/confirm, resolved read, reset, stale-revision, and invalid-value client evidence is tested in FTB-085 |
| `builder.editor-preview-resize` | Editor/Filament preview divider and keyboard/pointer resizing | presentation-only, ephemeral | No domain state, theme value, session, or server resource is changed; the browser constrains the local split to 280px minimums for both panes | None; no persistence or confirmation | No MCP tool; not available and intentionally UI-only. Initial width follows the existing responsive CSS split: `clamp(22rem, 26vw, 24rem)` below 1024px, `minmax(20rem, 42%)` at 640–767px, and `clamp(30rem, 32vw, 36rem)` from 1024px. After first layout it is held in memory and clamped to the available workspace minus the 12px handle and 280px opposite-pane minimum. A viewport resize reclamps the current width; at widths below 640px the existing stacked responsive preview is retained and the divider is not shown. |
| `builder.onboarding-tour` | Driver.js seven-step builder chrome onboarding and Tools replay | presentation-only; versioned browser-local completion marker | No theme, account, export, history, Inspector, or server state is mutated; completion is isolated to `ftb-onboarding-tour` schema version 1 and invalid values fail closed to first-run presentation | Skip, Escape, or Done records only the local completion marker; replay does not alter it or theme state | No MCP tool; not available and intentionally UI-only. This capability has no domain read/write surface, server persistence, authorization boundary, or AI-client mutation to expose. |

FTB-022 covers only local-theme list/export/import and pairing. It supersedes the
FTB-021 deferral to FTB-048 for those capabilities only; broader FTB-048 work and
all other local-theme operations remain out of scope. The local MCP relay is
disabled by default and only enabled in local/testing environments by explicit
configuration. It does not grant account identity or hosted-client access.

Canonical theme JSON is schema 10 with version-1 lock metadata. Versioned imports accept schemas 1–10 and migrate
1–9 to 10, preserving legacy values and initializing old themes unlocked. The existing `local_theme_export` and
`local_theme_import_preview` tools carry the full theme, including named user
tokens and per-value mode links, and import apply still requires browser
confirmation. Purpose-built per-lock inventory/read/preview/apply tools are covered above.
There is no anonymous mutator bypass; do not infer additional direct MCP
coverage for those UI capabilities. FTB-085 provides actual stdio-client evidence
for semantic-border discovery, unauthorized rejection, preview and confirmed apply.

FTB-183 adds registry-backed target discovery/read, typed canonical multi-value proposals and bounded status/provenance/preview acknowledgement reporting through `local_theme_token_operation`. [Local acceptance evidence](../verification/ftb-183.md#current-acceptance-checkpoint-after-the-retrospective) covers ordinary Build creation and existing-theme editing with a locked light shade, browser confirmation, persistence and computed light/dark colors. The agent's saved-state result remains distinct from rendering independently observed by Playwright; this does not enable hosted access or unrestricted CSS.

FTB-051 adds alternate UI input methods, not a new mutation or AI permission.
Opening, searching, changing tabs and dismissing never edit the theme. An explicit
color choice goes through the existing target field's validation, history and
projection path. No MCP tool is introduced or bypassed; this row does not claim
that direct field editing is MCP-capable.

## Commerce operation boundary

Read/view operations do not write. If the demo includes real commerce status
actions, mutations must use existing server-side validation, the existing panel
authorization, and the established domain service/model path. Show a preview of
the intended status transition, require explicit confirmation, and revalidate
authorization and current record state when applying it. Deletion, uploads, or
other operations outside this showcase contract are not added here. The
inventory does not grant AI callers extra permissions or claim MCP access where
no purpose-built tool exists.

## Upload MCP evidence boundary

`showcase_anonymous_upload_preview` accepts exactly `operation`, `filename`,
`mime_type`, and `size_bytes`, plus the defined confirmation fields
`confirmed` and `confirmation_token`. Its schema uses `operation: preview|commit`
and rejects additional properties. A `preview` request is read-only and needs no
confirmation; only a `commit` request requires the opaque five-minute token. The
handler repeats those checks, including
native argument types, so owner/session overrides, executable-like fields,
paths, filesystem references, base64, and content fields are refused rather
than ignored. Ownership is derived only from the authenticated MCP request.
The preview calls the same `TemporaryUploadStorage` validation and quota
decision boundary used by the UI, but performs no writes or cleanup. It accepts
metadata only: it does not inspect or scan file contents and therefore makes no
content-based executable-file claim.

The installed Laravel Boost v2.10.3 / Laravel MCP v1.0.1 contract exposes JSON
object arguments and has no verified safe binary upload/resource-input contract.
Consequently, an authenticated confirmed commit returns
`unsupported_upload_input`, while an unauthenticated stdio call returns
`authentication_required`; no MCP mutation coverage is claimed. Direct tests
and the actual `mcp:start laravel-boost` stdio transport verify registration,
schema discovery, initialization, tool calling, and owner/session override
refusal. A future binary transport must be added only if it can preserve the
same authenticated owner, validation, quota, and storage boundary.
