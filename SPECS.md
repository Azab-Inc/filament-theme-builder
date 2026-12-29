# Filament Theme Builder — Technical & Behavioral Specification

**Workspace design documentation:** [FTB-204](https://github.com/Azab-Inc/filament-theme-builder/issues/206) defines the [redesign target](./DESIGN.md) separately from the [current styles](./builder/DESIGN.md). The brief covers the whole editor, including responsive behavior and accessibility.

**Status:** Approved implementation specification  
**Product requirements:** [PRD.md](./PRD.md)  
**Implementation plan:** [TICKETS.md](./TICKETS.md)  
**Target:** Filament 5  
**Pre-1.0 integration/deployment branch:** dev

**Phase 2 technical specification:** [docs/phase-2/SPECS.md](./docs/phase-2/SPECS.md)

**Local natural-language MCP workflow:** [FTB-183](./TICKETS.md#ftb-183) / [#185](https://github.com/Azab-Inc/filament-theme-builder/issues/185). A visitor pairs the local builder with a configured coding agent and requests theme changes in natural language; the agent discovers capabilities, guides approval and proposes validated changes for browser confirmation. The confirmed result renders and persists. Local-first acceptance is saved in `95142da` with prerequisite `15ba61a`, not pushed; hosted access requires later design and verification.

<a id="scrollbar-theming"></a>
**Scrollbar theming:** [FTB-184](./TICKETS.md#ftb-184) / [#186](https://github.com/Azab-Inc/filament-theme-builder/issues/186) specifies global Filament scrollbar thumb/track colors and supported dimensions, radius and borders, with unique Inspector CSS-ID overrides, independent light/dark values, preview, export and MCP parity. Preserve accessible scrolling and document browser/OS limitations. Not implemented.

<a id="pairing-turnstile"></a>
**Production pairing bot protection:** [FTB-185](./TICKETS.md#ftb-185) / [#187](https://github.com/Azab-Inc/filament-theme-builder/issues/187) requires server-validated Cloudflare Turnstile before issuing production pairing IDs, fail-closed errors, and a development-only exemption without weakening existing pairing security. Not implemented.

<a id="primary-theme-choice"></a>
**Primary picker Theme choices:** [FTB-186](./TICKETS.md#ftb-186) / [#188](https://github.com/Azab-Inc/filament-theme-builder/issues/188) restores Theme swatches as resolved hex values while preserving mode isolation. Implemented in `33dee1c`; canonical checkpoint and Stage C handoff pass. [Verification](./docs/verification/ftb-186.md).

The approved [MCP editing-quality plan](./docs/superpowers/plans/2026-12-02-ftb-183-mcp-editing-quality.md) is implemented through the existing token-operation interface: registry-backed discovery/read, bounded validation details, canonical typed proposals, provenance, reported lock skips and correlated preview acknowledgements. [Acceptance evidence](./docs/verification/ftb-183.md#current-acceptance-checkpoint-after-the-retrospective) includes normal Build creation and a passing `openai/gpt-6.1-sol` existing-theme/locked-response journey, independently checked by Playwright. Custom CSS and hosted access are not supplied by this slice.

The `testing-mcp-10.md` `topbar` preview-validation defect and direct palette-lock identity mismatch are repaired in the worktree with focused regressions. Saved-state results remain distinct from preview application and visual observation. FTB-183 local acceptance and final Stage C handoff passed; no deployment or broader package acceptance is implied.

**Density spacing regression:** [FTB-181](./TICKETS.md#ftb-181) / [#183](https://github.com/Azab-Inc/filament-theme-builder/issues/183). Done (local commit `5a26a76`, not pushed): dropdown and preset buttons atomically apply existing density preset spacing keys 1–4 to canonical foundations and immediately update numeric controls. Reset restores default preset spacing; unrelated keys/settings and existing mode/generic MCP contracts remain unchanged. Failing-first unit/browser regressions pass, with history, persistence and serialization coverage. Original type-check/full units and alternate-output production build pass; the original standard-output permission failure and subsequent normal-build recovery are recorded in the [commands and evidence](./TICKETS.md#ftb-181).

**Panel properties planning:** [FTB-087](./TICKETS.md#ftb-087) / [#89](https://github.com/Azab-Inc/filament-theme-builder/issues/89); initial [research inventory](./docs/research/2026-11-18-panel-properties.md), [FTB-088 top navigation](./TICKETS.md#ftb-088), [FTB-089–102 navigation/layout](./TICKETS.md#ftb-089), [FTB-103–127 runtime/authentication](./TICKETS.md#ftb-103), [FTB-128–157 tenancy/search/styling](./TICKETS.md#ftb-128), and [FTB-158–180 menus/notifications/auth routes/registrations](./TICKETS.md#ftb-158). FTB-088 and the existing-branding prerequisite slice are verified in local `91c6abb`; [acceptance evidence](./docs/verification/ftb-088.md). Inventory and remaining option specifications remain incomplete.

**Panel configuration phase decision:** Non-visual configuration is deferred to the Composer package (Phase 2); its exact issue list and gate are recorded at [FTB-087](./TICKETS.md#ftb-087). Other issues carry the `Phase 1` label, including the umbrella for its online-builder work. The umbrella still spans both phases; Phase 1 features also need porting to the Composer package in Phase 2.

**Live-site PanelProvider export:** [Required acceptance contract](./TICKETS.md#production-panel-provider-export), mirrored in #26, #89 and all 46 open `visual config` issues. Export must deliver the requesting draft's portable, version-valid `AdminPanelProvider::panel()` configuration with correct false/unset semantics, imports and asset/font integration guidance; no demo request/query adapters, bridge hooks, auth bypasses, demo-only classes or temporary asset dependencies. PHP snippets accompany applicable CSS/JSON and preserve unrelated provider configuration; full providers are optional examples. Require test-first concurrent real Export UI, PHP/API validation, clean-reference runtime verification and applicable MCP parity. Acceptance remains pending.

**Public online preview isolation:** All applicable visual panel controls and UI/MCP preview paths must satisfy the [deployed multi-user preview isolation acceptance contract](./TICKETS.md#deployed-preview-isolation), mirrored in #89 and all 46 open `visual config` issues on 2026-11-19. Conflicting visitor/tab values must remain independent across edits, history, imports, refresh, navigation and Livewire; no shared configuration writes or visitor-state leakage under Octane/FrankenPHP. Verify each API's lifecycle and require test-first concurrent production Compose browser and applicable MCP evidence. [Research and current gaps](./docs/research/2026-11-19-preview-concurrency-isolation.md).

**Deferred editor-layout design:** [Editor Layout Modes Promotion](./docs/superpowers/specs/2026-10-12-editor-layout-modes-promotion.md) ([FTB-050](./TICKETS.md#ftb-050), [GitHub #50](https://github.com/Azab-Inc/filament-theme-builder/issues/50)).

**Deferred color-input design:** [Color Picker and Tailwind Palette Selection](./docs/superpowers/specs/2026-10-12-color-picker-tailwind-palette-selection.md) ([FTB-051](./TICKETS.md#ftb-051), [GitHub #51](https://github.com/Azab-Inc/filament-theme-builder/issues/51)).

**Builder value padlock design:** [Builder Value Padlocks](./docs/superpowers/specs/2026-10-13-builder-value-padlocks-design.md) ([FTB-052](./TICKETS.md#ftb-052), [GitHub #52](https://github.com/Azab-Inc/filament-theme-builder/issues/52)). Implemented in local `3dcbbda` (not pushed): schema-10/version-1 metadata, effective-value snapshots, unresolved-target discovery with fail-closed locking, explicit unlock-only protection, independent fresh imports, current-draft lock precedence and confirmed theme-draft MCP. [Verification and approved boundaries](./docs/verification/ftb-052.md).

<a id="deferred-builder-component-composable-refactor"></a>
**Deferred builder component/composable refactor:** [Refactor builder into components, composables, and utilities](./docs/superpowers/specs/2026-10-14-builder-component-composable-refactor.md) ([FTB-053](./TICKETS.md#ftb-053), [GitHub #53](https://github.com/Azab-Inc/filament-theme-builder/issues/53)). This is a behavior-preserving structural refactor only; it does not lift the existing demo-first gate or implement FTB-050/051/052.

<a id="deferred-hierarchical-padding-controls"></a>
**Urgent hierarchical padding design:** [Hierarchical Padding Controls](./docs/superpowers/specs/2026-10-14-hierarchical-padding-controls.md) ([FTB-054](./TICKETS.md#ftb-054), [GitHub #54](https://github.com/Azab-Inc/filament-theme-builder/issues/54)). Readiness reconciled on 2026-10-22; schema V5, leaf-only defaults, and shared resolver/MCP integration are approved. See the [implementation plan](./docs/superpowers/plans/2026-10-22-hierarchical-padding-controls.md) and completed verification in [FTB-054](./TICKETS.md#ftb-054).

<a id="deferred-filament-topbar-visibility"></a>
**Deferred Filament topbar visibility:** [FTB-055](./TICKETS.md#ftb-055) / [GitHub #55](https://github.com/Azab-Inc/filament-theme-builder/issues/55), specified at [#filament-topbar-visibility](#filament-topbar-visibility). This is a concise planning contract for a Phase 1 Filament runtime control, not the builder toolbar or a Phase 2 feature; readiness remains subject to prerequisite evidence and existing repository gates.

**All-text color controls:** [FTB-056](./TICKETS.md#ftb-056) / [GitHub #56](https://github.com/Azab-Inc/filament-theme-builder/issues/56), specified at [Component text-color controls](#component-text-color-controls). Every text target throughout the Filament application must be covered; missing registry mappings are implementation work, not exclusions. Implemented and accepted as FTB-056 with the [verification evidence](./docs/verification/ftb-056.md).

<a id="filament-component-variant-coverage"></a>
**Filament component/variant coverage:** [Component and Variant Coverage](./docs/superpowers/specs/2026-11-18-filament-component-variant-coverage-design.md) and [Chart Widget Theming](./docs/superpowers/specs/2026-11-18-chart-widget-theming-design.md) ([FTB-070](./TICKETS.md#ftb-070) / [GitHub #72](https://github.com/Azab-Inc/filament-theme-builder/issues/72)). Charts are the first vertical slice; forms, tables, actions, notifications, schemas, support primitives, and panel surfaces follow the same verified-selector rule. Renderer-backed series colors and chart types are not CSS-addressable and require generated chart integration.

**Approved inventory interpretation (2026-12-20):** [FTB-071](https://github.com/Azab-Inc/filament-theme-builder/issues/73) retains every one of the 132 specification targets, plus the two existing manifest additions, with explicit acceptance levels and honest absent/blocked records. Canvas-only targets do not receive invented DOM selectors; shared selectors require explicit owner-bound aliases. Inventory presence does not imply supported controls or completion of later chart slices. The [specification clarification](./docs/superpowers/specs/2026-11-18-filament-component-variant-coverage-design.md#ftb-071-inventory-acceptance-clarification) preserves the existing coverage/release gates.

**Approved chart slice boundary (2026-12-21):** [FTB-072](https://github.com/Azab-Inc/filament-theme-builder/issues/74) may implement its 21 CSS-addressable controls using existing schema-10 overrides and additive numeric MCP inputs with registry bounds. This does not authorize renderer-backed palettes/type mutations or a new theme-state format. Its original Tailwind acceptance requirement remains open for [FTB-025](https://github.com/Azab-Inc/filament-theme-builder/issues/25); local CSS work alone cannot close the issue. Progress and verification belong in the ticket, not this specification.

**Builder stylesheet compliance:** [Builder Stylesheet Tailwind Compliance](./docs/superpowers/specs/2026-11-18-builder-stylesheet-tailwind-compliance-design.md) ([FTB-076](./TICKETS.md#ftb-076) / [GitHub #78](https://github.com/Azab-Inc/filament-theme-builder/issues/78)), with the [implementation plan](./docs/superpowers/plans/2026-11-18-builder-stylesheet-tailwind-compliance.md). This is a behavior-preserving refactor of the builder's own chrome; it does not change the exported user-theme format or any Filament runtime surface.

<a id="border-side-controls"></a>
**Border-side controls:** [Border Side Controls](./docs/superpowers/specs/2026-11-18-border-side-controls-design.md) ([FTB-084](./TICKETS.md#ftb-084) / [GitHub #88](https://github.com/Azab-Inc/filament-theme-builder/issues/88)), delivered by [FTB-085](./TICKETS.md#ftb-085) / [#87](https://github.com/Azab-Inc/filament-theme-builder/issues/87) semantic controls then [FTB-086](./TICKETS.md#ftb-086) / [#86](https://github.com/Azab-Inc/filament-theme-builder/issues/86) raw Inspector. Open/Testing: V8 implementation saved in `4562f2e` includes physical edge controls, uncapped nonnegative widths, ring-backed projection and MCP paths. Final full-unit gate remains blocked by concurrent stylesheet token naming. [Verification and supported scopes](./docs/verification/ftb-084-border-sides.md), [issue index](./ISSUES.md).

This is the implementation contract. PRD.md defines the product problem and outcomes. TICKETS.md contains the executable vertical slices. Each section below links to the ticket or tickets that implement it.

Remaining builder feature work follows the demo-complete gate recorded in root AGENTS.md and TICKETS.md. Those records already evidence completion of FTB-009A/B/010/011/013/014/015/016/017/018; the earlier blocked summary here was stale. FTB-012's density-only partial was completed on 2026-11-28; see its [acceptance and verification](./TICKETS.md#ftb-012). This reconciliation does not complete or relax any other prerequisite on behalf of padding work. Operational FTB-027 and FTB-028 retain their separate status and evidence; they are not substitutes for the demo gate.

## 1. Repository and application boundary

### Builder onboarding tour — delivered 2026-11-19

The approved [Driver.js onboarding design](./docs/superpowers/specs/2026-11-18-driverjs-onboarding-tour-design.md) is implemented by [FTB-066–069](./TICKETS.md#ftb-066), GitHub #68–71. Driver.js 1.3.6 presents seven stable-anchor steps, isolated schema-1 local completion, validated preview readiness, and Tools replay without editing theme state. Integrated verification and its environment limitations are recorded in TICKETS.md: 728 unit tests, type-check, Compose production build, and 16 focused browser tests across both layouts/modes and desktop/narrow viewports.

The project is one repository containing two sibling applications:

- builder — Vue 3, Vite, Pinia, npm;
- demo — Laravel 13, PHP 8.5, Filament 5.

The apps stay independent in source while presenting one product in production. Laravel development uses Sail. Root commands should provide setup, dev, test, E2E, and build shortcuts.

GitHub Actions must not be introduced.

**Tickets:** [FTB-001](./TICKETS.md#ftb-001), [FTB-037](./TICKETS.md#ftb-037)

## 2. Public routing

Production exposes:

- / — compiled Vue builder;
- /theme/<id> — builder loading a shared theme;
- /demo/* — Filament demo;
- /api/* — small Laravel API surface.

Keeping builder and demo on one origin simplifies iframe communication and deployment.

**Tickets:** [FTB-002](./TICKETS.md#ftb-002), [FTB-029](./TICKETS.md#ftb-029), [FTB-035](./TICKETS.md#ftb-035)

## 3. Production runtime

Laravel runs with Octane on FrankenPHP. FrankenPHP's integrated Caddy is the reference web server; the reference stack does not add a second Caddy proxy.

Reference topology:

~~~text
FrankenPHP / Caddy / Octane
├── /          Vue static build
├── /demo/*    Laravel + Filament
└── /api/*     Laravel APIs

Scheduler container
├── demo reset
├── share expiry cleanup
└── upload cleanup

Persistent: shares.sqlite
Disposable/rebuildable: demo.sqlite and demo uploads
~~~

Octane-safe code must not leak request/visitor state through mutable long-lived singletons or statics. Workers must recycle periodically.

**Tickets:** [FTB-035](./TICKETS.md#ftb-035)

## 4. Canonical theme state

Structured, versioned JSON is the single source of truth. CSS and PanelProvider output are projections of that state.

Conceptual domains:

~~~text
schemaVersion
metadata
global foundations
light values
dark values
components
raw inspector overrides
icons
panel/runtime configuration
custom CSS
~~~

Required invariants:

1. Every editable/imported/shared theme has a schemaVersion.
2. Presets are normal theme state.
3. Local themes, JSON files, and shares use the same representation.
4. Older state migrates sequentially to the current schema.
5. Undo/redo operates on meaningful theme changes.

Suggested Pinia domains: theme, history, preview, inspector, localThemes, share, editorUI.

**Tickets:** [FTB-003](./TICKETS.md#ftb-003), [FTB-021](./TICKETS.md#ftb-021), [FTB-022](./TICKETS.md#ftb-022)

## 5. Inheritance

Visual values inherit:

~~~text
Global
↓
Component
↓
Variant
↓
State
~~~

Children default to Inherit rather than storing copies. Resetting an individual override removes it and returns to inherited/default behavior.

Minimal export writes explicit deviations. Fully Explicit export resolves inheritance and writes the complete selected theme representation.

**Tickets:** [FTB-006](./TICKETS.md#ftb-006), [FTB-024](./TICKETS.md#ftb-024)

## 6. Semantic theme-control registry

A version-aware registry maps semantic Filament concepts to real selectors and supported controls.

Each entry should carry a stable semantic ID, label, family, selector set, variant/state metadata, supported controls, compatibility metadata, and inspector matching information.

The registry drives:

- semantic editor controls;
- Inspector resolution;
- CSS generation;
- coverage tracking;
- compatibility work when Filament changes markup.

Stable Filament semantic classes are preferred over structural selectors.

**Tickets:** [FTB-006](./TICKETS.md#ftb-006), [FTB-032](./TICKETS.md#ftb-032)

## 7. Live preview bridge

The preview is the real Filament app in an iframe.

Normal editing flow:

~~~text
Vue control
→ canonical state
→ generated preview CSS
→ postMessage
→ preview bridge
→ managed style element
→ real Filament DOM
~~~

The bridge uses a small versioned message protocol. Conceptual messages include theme CSS replacement, preview mode, inspector enable/disable, hover/select events, ready state, and runtime-refresh requests.

Origin validation is mandatory.

Normal changes such as colors, typography, radii, spacing, component overrides, and custom CSS must not need Laravel requests, page reloads, or Vite rebuilds.

**Tickets:** [FTB-003](./TICKETS.md#ftb-003), [FTB-007](./TICKETS.md#ftb-007)

## 8. Runtime-only Filament settings

Some appearance settings require PHP/Panel configuration.

Every such setting is classified as:

- preview-emulatable;
- runtime-refresh-required;
- export-only.

The preview may emulate a setting only when the result accurately represents Filament behavior. Otherwise use controlled refresh or clearly mark it export-only.

<a id="filament-topbar-visibility"></a>
### Filament panel topbar visibility

FTB-055 adds an explicit Show/Hide control for the **Filament host panel topbar** in the builder's Panel/runtime group. It is not the builder's own toolbar, a CSS topbar-color control, a sidebar/top-navigation mode, or a blanket root-style filter. The canonical value is sparse and tri-state: unset/inherited preserves the host's current native default; explicit values are validated booleans only. Existing JSON without the field migrates with no change, and reset removes the explicit value to return to that default. The control remains accessible while the host topbar is hidden and can re-enable it without losing the editor theme or draft.

The value participates in canonical autosave/reload, JSON import/export, reset, undo/redo, validation, and the existing controlled runtime-refresh bridge. Runtime refresh may clear the active Inspector document only as an existing protocol side effect; it must retain the editor draft and existing origin/protocol and runtime-side-effect safeguards. Preview evidence must use the real Filament DOM, including desktop/mobile, sidebar, and top-navigation combinations, and must preserve native search, profile/user, notification, sidebar/mobile, and top-navigation behavior without inventing alternate menus or moving hidden contents. Unsupported/conflicting combinations warn and preserve the selected setting rather than silently changing it.

PanelProvider export emits `->topbar(true)` or `->topbar(false)` as valid PHP booleans and omits the method when the value is inherited. CSS export and installation guidance must not claim that CSS alone hides the actual Filament topbar. The installed Filament 5.9 baseline and official Filament 5 documentation (`topbar(false)`) are the authority for runtime behavior.

**Tickets:** [FTB-055](./TICKETS.md#ftb-055), [GitHub #55](https://github.com/Azab-Inc/filament-theme-builder/issues/55)

**AI operability:** Purpose-built MCP discovery/read/preview/confirm/set/reset must use the same domain services, strict boolean validation, authorization, confirmation, and apply-time revalidation as the UI. Capability inventory coverage, meaningful authorization tests, and an actual AI-client verification flow are required before completion; no UI-only mutation shortcut or unsupported capability claim is permitted.

**Tickets:** [FTB-018](./TICKETS.md#ftb-018), [FTB-026](./TICKETS.md#ftb-026), [FTB-055](./TICKETS.md#ftb-055)

## 9. Inspector

Inspector is a V1 feature.

Hover highlights the candidate target. Selection keeps a visible outline, resolves the element through the registry when possible, navigates the editor, and displays a semantic breadcrumb such as Button › Primary › Default.

The selected target exposes both:

- normal semantic controls;
- Advanced raw-element styling.

When registry coverage is incomplete, the tool proposes the most stable selector available. Stable Filament classes win over structural selectors. Fragile selectors receive a warning and remain editable.

Raw overrides live in canonical state and participate in history, persistence, JSON, sharing, preview, and CSS export.

**Tickets:** [FTB-007](./TICKETS.md#ftb-007), [FTB-008](./TICKETS.md#ftb-008)

**Unique repeated-element targeting:** [Inspector Unique Element IDs](./docs/superpowers/specs/2026-11-26-inspector-unique-element-ids-design.md) ([FTB-182](./TICKETS.md#ftb-182)). A selected repeated class target can opt into a generated, editable CSS ID while preserving the shared class rule as its baseline. The ID assignment, occurrence binding, raw override, light/dark values, persistence, history, JSON export, preview bridge, and vanilla CSS export must remain validated and deterministic.

FTB-182 acceptance is complete; the [criterion-to-assertion map](./docs/verification/ftb-182.md) records local completion `48bf507` and verification/runtime repairs `62e2302`. Requirements above remain unchanged. The [Jenkins-only verification retrofit](./docs/verification/2026-11-27-agent-retrofit.md) is an initial FTB-034 slice, not completion of its deployment/release-monitoring scope.

## 10. Foundations

Global editing includes:

- primary, success, warning, danger, info, gray;
- page, sidebar, topbar, card/elevated, input surfaces;
- default/strong borders;
- primary, muted, disabled text;
- separate light/dark values where relevant;
- generated 50–950 shades with individual advanced overrides;
- system fonts, curated Google Fonts, custom font-family;
- global radius, borders, shadows;
- global spacing scale;
- Compact, Default, Spacious density.

The builder does not host custom font files. Export guidance explains how the user's project must load them.

**Tickets:** [FTB-005](./TICKETS.md#ftb-005), [FTB-031](./TICKETS.md#ftb-031)

## 11. Editor information architecture

The editor uses searchable categories rather than one huge form:

- Foundations;
- Layout;
- Components;
- Recently edited;
- Favourites.

Component organization follows Filament concepts where useful: actions, forms/schemas, tables, infolists, widgets, notifications, navigation, modals, and panel UI.

Inspector may jump directly to a category/control.

The editor is desktop-first but must not be intentionally unusable on mobile.

**Tickets:** [FTB-005](./TICKETS.md#ftb-005), [FTB-007](./TICKETS.md#ftb-007)

## 12. Icons

Support:

1. default icon behavior;
2. global icon pack/style presets;
3. individual semantic icon overrides.

Individual overrides beat the chosen pack. When replacement is configuration rather than CSS, export proper Filament configuration instead of a CSS hack.

**Tickets:** [FTB-017](./TICKETS.md#ftb-017), [FTB-026](./TICKETS.md#ftb-026)

## 13. Branding and layout configuration

Support app name, normal logo, dark logo, favicon, logo height, brand typography, content width/sidebar behavior, and agreed appearance-related PanelProvider options.

Brand/runtime values remain part of canonical theme state even when their export target is PHP instead of CSS.

**Tickets:** [FTB-018](./TICKETS.md#ftb-018)

## 14. Demo domain

The real Filament demo is a coherent e-commerce back office.

Models include customers, addresses, products, categories, variants, tags, reviews, orders, order items, payments, refunds, shipments, status history, inventory, suppliers, discounts, and notes/activity where useful.

Relationships deliberately cover BelongsTo, HasMany, BelongsToMany, polymorphic relationships, attach/detach, and associate/dissociate.

Seed data must look realistic while remaining deterministic enough for screenshot tests.

**Tickets:** [FTB-009A](./TICKETS.md#ftb-009), [FTB-009B](./TICKETS.md#ftb-009b)

## 15. Relation Managers and Nested Resources

Both are explicit coverage areas. The demo uses Relation Managers where related records naturally belong in a parent resource and Nested Resources where full-page related editing is appropriate.

Relationship UI must include relevant forms, tables, actions, attach/detach, and associate/dissociate flows.

**Tickets:** [FTB-010](./TICKETS.md#ftb-010), [FTB-039](./TICKETS.md#ftb-039)

## 16. Showcase coverage

Dedicated showcase areas cover:

- Forms & Schemas;
- Tables;
- Infolists;
- Actions & Modals;
- Notifications;
- Widgets;
- Navigation;
- Authentication/Profile/Tenant UI;
- States.

The goal is every visually distinct first-party Filament 5 surface, not every API permutation. Identical rendering does not need duplicate fixtures.

All showcase output must be real Filament output.

FTB-012 density is a shared structural foundation with finite Compact/Default/Spacious presets, not a light/dark mode-link target. UI and authenticated MCP set/reset use the same atomic density/spacing actions; MCP discovery advertises supported values and per-target read/preview/set/reset actions. Writes require browser preview, explicit confirmation and revision revalidation; read uses the existing canonical theme export boundary. Invalid targets/actions/values, canceled previews and stale confirmations must not mutate the theme. Preserve unrelated semantic/raw/palette/user-token values and non-preset spacing. Verify actual Products/Orders/Inventory geometry and native reset parity. [Acceptance evidence](./TICKETS.md#ftb-012).

**Tickets:** [FTB-011](./TICKETS.md#ftb-011), [FTB-012](./TICKETS.md#ftb-012), [FTB-013](./TICKETS.md#ftb-013), [FTB-014](./TICKETS.md#ftb-014), [FTB-015](./TICKETS.md#ftb-015)

## 17. Forced states

Showcase tooling can deterministically force states such as hover, focus, filled, validation error, disabled, loading, selected, empty, open modal, and visible notification.

Forced states must not permanently corrupt demo data and must be stable enough for Playwright screenshots.

**Tickets:** [FTB-016](./TICKETS.md#ftb-016), [FTB-033](./TICKETS.md#ftb-033)

## 18. Demo authentication

The main demo remains public.

A real login route displays:

~~~text
Username: user
Password: password
~~~

Those credentials work, but login is not required for normal preview access.

Profile/authentication/tenant UI that does not naturally appear anonymously is shown through controlled showcase states.

**Tickets:** [FTB-002](./TICKETS.md#ftb-002), [FTB-015](./TICKETS.md#ftb-015)

## 19. Demo database lifecycle

The demo uses a known-good SQLite snapshot restored every ten minutes.

Requirements:

- reset is repeatable and effectively atomic;
- UI says Demo data resets every 10 minutes;
- temporary uploads are cleaned during maintenance;
- destructive operations may be simulated/constrained if unrestricted behavior could ruin the showcase;
- create/edit/action UX remains realistic enough for theming.

shares.sqlite is completely separate and never reset with demo.sqlite.

Approved reset regression repair: valid SQLite snapshot restoration preserves the
destination inode and existing connections through SQLite3 backup-in-place;
busy/failed restore leaves the destination intact. Generic non-SQLite snapshots
retain atomic replacement. Missing SQLite3 support fails closed for SQLite data.
Persistent share data remains excluded. [Verification](./docs/verification/ftb-182.md).

**Tickets:** [FTB-028](./TICKETS.md#ftb-028), [FTB-035](./TICKETS.md#ftb-035)

## 20. Demo upload safety

Allowed uploads: JPEG, PNG, WebP, PDF.

Limits:

- 5 MB per file;
- 25 MB per anonymous user bucket;
- 500 MB global temporary storage ceiling.

Near the global ceiling, purge oldest temporary files until usage is about 400 MB. Uploaded files must not be executable as application code.

Upload quotas are independent of share-count quotas.

**Tickets:** [FTB-027](./TICKETS.md#ftb-027), [FTB-028](./TICKETS.md#ftb-028)

## 21. Local themes

Users can create, open, rename, duplicate, delete, and autosave multiple local themes.

Autosave is debounced. Deletion requires confirmation. Undo/redo affects the active theme without mutating unrelated saved themes.

**Tickets:** [FTB-021](./TICKETS.md#ftb-021)

## 22. JSON portability and migrations

Editable theme JSON includes schemaVersion.

Import flow:

1. validate envelope and size;
2. run sequential schema migrations;
3. validate current state;
4. open/save as an editable theme.

Invalid input must fail safely without damaging the current theme.

Hosted shares use the same migration mechanism.

**Tickets:** [FTB-022](./TICKETS.md#ftb-022), [FTB-029](./TICKETS.md#ftb-029)

## 23. Advanced Custom CSS

Custom CSS is stored as CSS text, applied after generated CSS, previewed live, and included in local persistence, JSON, shares, and final export.

It is CSS-only. The approved grammar is conservative: rules, declarations, and comments only, bounded to 64 KiB; at-rules, URLs, CSS escapes, and HTML/JavaScript/style-tag content are rejected, including in comments. The product must not execute user JavaScript or HTML style tags. Typed MCP/relay boundaries continue to refuse nonempty custom CSS.

**Tickets:** [FTB-023](./TICKETS.md#ftb-023)

## 24. CSS export

Two independent choices are exposed.

### Strategy

- Minimal — explicit differences only;
- Fully Explicit — resolved complete theme.

### Syntax

- Vanilla CSS — default;
- Tailwind @apply.

Tailwind mode should remain genuinely utility-based. If a selected value needs a custom Tailwind utility/theme token, generate that construct rather than silently producing large vanilla declaration blocks. If a transformation is not safe, warn instead of emitting incorrect code.

Output is readable, grouped, commented, and not minified.

Header comment:

~~~css
/* Generated with Filament Theme Builder */
~~~

**Tickets:** [FTB-004](./TICKETS.md#ftb-004), [FTB-024](./TICKETS.md#ftb-024), [FTB-025](./TICKETS.md#ftb-025)

## 25. PanelProvider export

Users can choose:

- relevant method/configuration snippets;
- complete example AdminPanelProvider.

Snippet mode is recommended for existing applications.

The UI clearly distinguishes CSS settings from PHP/runtime/icon/branding settings and never encourages overwriting unrelated provider logic.

**Tickets:** [FTB-018](./TICKETS.md#ftb-018), [FTB-026](./TICKETS.md#ftb-026), [FTB-055](./TICKETS.md#ftb-055)

## 26. Installation guidance

Export produces tailored instructions for the features actually used, including where theme.css belongs, how to register/use the custom theme, any PanelProvider changes, font-loading guidance, and normal asset build steps.

Instructions must work without assuming an otherwise-empty provider.

**Tickets:** [FTB-026](./TICKETS.md#ftb-026)

## 27. Presets

Presets are canonical theme documents.

Initial set should be roughly five to eight distinct directions such as Default, Minimal, Soft, Sharp, Corporate, Midnight, Colorful, and Compact.

Stock Filament is the first-visit default. Applying a preset replaces the current theme and warns before overwriting edited work.

**Tickets:** [FTB-020](./TICKETS.md#ftb-020)

## 28. Responsive preview and comparison

Preview supports Desktop, Tablet, Mobile, and arbitrary draggable width. Current width is visible.

Before/after comparison uses a draggable split between untouched stock Filament and the current theme on equivalent content/state where practical.

**Tickets:** [FTB-019](./TICKETS.md#ftb-019)

## 29. History and reset

Required keyboard behavior:

- Ctrl/Cmd + Z — undo;
- Ctrl/Cmd + Shift + Z — redo.

Reset works at theme, section, component, and individual property levels. Property reset removes the explicit override and returns to inheritance.

**Tickets:** [FTB-003](./TICKETS.md#ftb-003), [FTB-005](./TICKETS.md#ftb-005), [FTB-006](./TICKETS.md#ftb-006)

## 30. Share storage

Sharing uses persistent shares.sqlite, separate from disposable demo state.

A share stores a non-guessable public ID, canonical payload, timestamps, expiry, and privacy-preserving ownership metadata.

Maximum theme payload is 256 KB.

**Tickets:** [FTB-029](./TICKETS.md#ftb-029)

## 31. Share API and ownership rules

Publishing a theme validates the payload, derives the anonymous identity, enforces limits, creates or updates that identity's one active share, and returns public URL + expiry metadata.

Identity combines:

- random browser UUID;
- server-secret keyed hash of normalized IP.

Raw IPs are not persisted.

Limits:

- one active share per browser identity;
- maximum five active browser identities/shares per IP hash;
- one share mutation per hour per identity.

Re-sharing from the same browser identity updates the existing public URL instead of creating another.

These are abuse controls, not human identity guarantees.

**Tickets:** [FTB-029](./TICKETS.md#ftb-029), [FTB-030](./TICKETS.md#ftb-030)

## 32. Share expiry UX

Shares expire after five days.

Opening a valid share shows a toast with the remaining lifetime in human language.

Expired data is purged. An expired URL displays a friendly expiry page with a path to start a new theme.

**Tickets:** [FTB-030](./TICKETS.md#ftb-030)

## 33. Accessibility guidance

The builder calculates contrast for relevant foreground/background combinations and warns when expected thresholds are missed.

Warnings identify the problematic pair but do not block editing, saving, sharing, or export. The tool does not claim whole-product WCAG certification.

**Approved scope (2026-12-16):** Foundation primary and muted text against page, sidebar, topbar, card, elevated and input surfaces use normal-text AA 4.5:1 guidance (12 evaluated pairs per mode). Disabled text against the same surfaces is informational/exempt (6 pairs per mode); both modes total 36 results. Transparent, alpha-blended and unresolved colors are reported as unavailable, never passing. Guidance follows canonical mode inheritance, explicit overrides and history; the paired MCP discovery/read capability uses the same analysis and rejects mutations. Semantic/raw overrides, custom CSS and rendered component/state combinations are explicitly outside this catalog, not certified or silently evaluated.

**Tickets:** [FTB-031](./TICKETS.md#ftb-031)

## 34. Coverage manifest

COVERAGE.md is the public source of truth for first-party Filament 5 visual coverage.

Entries use stable identifiers and Supported / Partial / Missing / Not applicable status. The builder exposes an interactive coverage page based on the same source of truth.

The manifest records minimum supported and latest tested Filament versions.

1.0 requires all identified visually distinct first-party features to reach the agreed supported state.

**Approved manifest boundary (2026-12-17):** Author the ledger in `COVERAGE.md`; the builder consumes a byte-identical generated equivalent checked by monorepo tests/builds before packaging. The fixed inventory comprises the 132 IDs in the [component/variant specification](./docs/superpowers/specs/2026-11-18-filament-component-variant-coverage-design.md#inventory), plus `page.nested-resource` and `navigation.profile`. Registry/showcase references are validated; selector or fixture presence alone never proves Supported. Partial/Missing entries block the objective gate. Minimum supported and latest tested Filament are recorded separately. The interactive view and paired MCP discovery/read share the same parsed manifest; the MCP target is read-only and cannot change theme/history. Future inventory additions require approval; delivery of this ledger does not complete missing component/variant implementation or the release gate.

**Approved manifest contract (2026-12-28, [FTB-039](./TICKETS.md#ftb-039) / [FTB-191](./TICKETS.md#ftb-191)):** The manifest uses one unversioned schema identifier, `filament-visual-coverage`, with no `@version` suffix and no backward-compatibility or migration path; the contract was never deployed. It includes the `not-applicable` status for features explicitly documented as non-themable or visually identical with justification. Such entries require evidence beginning with `Not applicable:` or `Not applicable -` plus a reason, may have no registry reference, and do not block the objective gate. Partial and Missing entries still block; Supported entries require a registry reference and verified evidence. The fixed 134-ID inventory is unchanged. Implementation is tracked by [FTB-191](./TICKETS.md#ftb-191).

**Tickets:** [FTB-032](./TICKETS.md#ftb-032), [FTB-039](./TICKETS.md#ftb-039)

## 35. Testing seams

<a id="scoped-verification"></a>
**[FTB-190](https://github.com/Azab-Inc/filament-theme-builder/issues/192):** Select checks by stable ID and bind handoffs to recorded executions and current evidence. Enforce catalog parity, complete evidence for coverage readiness, and bounded model retries before any tool use. See [handoff](./docs/verification/handoff.md) and [client policy](./docs/ai-operability/mcp-test-model-selection.md).

Tests should prefer external behavior over private implementation.

The highest-value seam is the real Vue builder controlling the real Filament iframe.

### Laravel/PHP

Test share rules, expiry, identity limits, reset behavior, upload quotas/cleanup, and runtime configuration.

### Vue

Test schema migration, inheritance, generators, local-theme state, and history where browser integration is unnecessary.

### Playwright

Test edit → preview, Inspector, light/dark, responsive preview, before/after, JSON flow, CSS export, sharing, and representative demo/auth/showcase states.

### Visual regression

Use deterministic seeded data and forced states for screenshot comparisons across the main showcase families.

Chromium is the primary CI browser, while implementation should stay compatible with modern evergreen browsers.

**Tickets:** [FTB-033](./TICKETS.md#ftb-033)

## 36. Filament upgrade handling

The project supports a compatible Filament 5 range and records minimum supported + latest tested versions.

A new Filament release is tested before deployment. Registry or markup breakage should surface through E2E/visual failures.

Upstream release detection never automatically deploys.

**Tickets:** [FTB-032](./TICKETS.md#ftb-032), [FTB-033](./TICKETS.md#ftb-033), [FTB-034](./TICKETS.md#ftb-034)

## 37. Jenkins

Jenkins is the only CI/CD platform.

One parameterized pipeline always performs required build/test stages. Manual runs expose DEPLOY=false by default; DEPLOY=true deploys only after all required checks pass.

Before 1.0, deployable source is dev.

Jenkins checks hourly for a newer supported Filament release. If one exists, the same pipeline tests the updated dependency in its workspace with deployment disabled. The automatic check must not commit or deploy an unreviewed dependency change.

**Tickets:** [FTB-034](./TICKETS.md#ftb-034)

## 38. Branch and release model

Before 1.0:

~~~text
feature/* → dev
~~~

dev is integration and Alpha/Beta deployment. main is reserved for the stable line.

Releases progress through 0.x, Alpha, Beta, then 1.0 when the acceptance contract is met.

**Tickets:** [FTB-038](./TICKETS.md#ftb-038), [FTB-040](./TICKETS.md#ftb-040)

## 39. Product identity

The builder itself is neutral, compact, restrained, and design-tool oriented.

Primary copy:

**Filament Theme Builder**  
Build your Filament theme visually.

Footer:

**An open-source project from Azaber**

The UI must not imply that the project is an official Filament product or that Filament and Azaber are the same company.

**Tickets:** [FTB-038](./TICKETS.md#ftb-038)

## 40. Microsoft Clarity

Hosted analytics use Microsoft Clarity only after explicit visitor opt-in. The builder forwards fixed usage events into an isolated sandbox. Withdrawal closes the analytics frame across tabs. Keep the public project ID empty until hosted compatibility is verified.

Custom CSS and theme-editor content should be masked/excluded where reasonably possible. Local development must work with Clarity disabled.

**Tickets:** [FTB-036](./TICKETS.md#ftb-036)

## 41. Documentation and contribution rules

Before Alpha the repo contains README, PRD, SPECS, TICKETS, CONTRIBUTING, ARCHITECTURE, and COVERAGE.

The future documentation website is a separate repository.

New theme-control coverage should normally include semantic registry support, a real showcase fixture, and appropriate automated tests.

**Tickets:** [FTB-037](./TICKETS.md#ftb-037)

## 42. Alpha acceptance

Public Alpha is ready when a first-time visitor can:

1. start from stock Filament;
2. edit and immediately preview a theme;
3. use Inspector on the supported core set;
4. switch light/dark and viewport sizes;
5. undo/reset;
6. save locally or as JSON;
7. export usable CSS;
8. create/open a temporary share;
9. follow installation guidance.

Operational upload/reset/share safeguards must also work.

Complete Filament coverage is not required for Alpha.

**Tickets:** [FTB-038](./TICKETS.md#ftb-038)

## 43. 1.0 acceptance

1.0 is reached only when:

1. every visually distinct first-party Filament 5 feature identified in COVERAGE.md is supported;
2. each has a real fixture;
3. each relevant visual feature has a semantic or supported advanced theming path;
4. light/dark behavior is verified;
5. responsive preview and before/after work;
6. Inspector works across the coverage surface;
7. Vanilla and Tailwind @apply exports work;
8. Minimal and Fully Explicit exports work;
9. local themes and JSON migrations work;
10. share expiry/limits/persistence work;
11. Playwright and visual regression pass;
12. Jenkins passes against the supported Filament baseline;
13. installation/export guidance is correct.

**Tickets:** [FTB-039](./TICKETS.md#ftb-039), [FTB-040](./TICKETS.md#ftb-040)

## 44. Out of scope

This specification excludes:

- Filament 3/4 support;
- guaranteed arbitrary third-party plugin coverage;
- user accounts;
- paid tiers;
- cloud account project storage;
- custom font hosting;
- arbitrary JavaScript injection;
- GitHub Actions;
- a separate share microservice;
- permanent Node production hosting;
- the full documentation website in this repo;
- automatic deployment solely because a new Filament version was released.

Future work that introduces these items requires new tickets/specification rather than silent scope expansion.

<a id="component-text-color-controls"></a>
## 45. Component text-color controls

Implementation must follow the project-specific [theme text controls checklist](./docs/theme-text-controls.md).
Coverage levels are `component-verified`, `fixture-verified`, `application-wide-verified`,
`non-text`, and `not-applicable`; each registry target must carry one explicit level and
the inventory must preserve the evidence and any excluded gap.

FTB-056 must make **all text colors throughout the Filament application customizable**, not just headings or targets that already have registry mappings. Coverage includes every text-bearing component, nested slot, dynamically rendered surface, and applicable interaction state. The implementation must add missing mappings, controls, fixtures, and preview/export support rather than omit a target because it is currently unmapped. A blanket DOM-root `color` rule or an Advanced/raw CSS workaround is not evidence of complete coverage.

The coverage inventory must include body and headings; widget/card/stat titles, values, descriptions, and chart labels/legends; button/action labels; badges, links, navigation/sidebar/topbar items, breadcrumbs, tabs, menus, tooltips, and user/tenant controls; form input/textarea/select values, options, placeholders, labels, legends, hints, helper/error/validation messages, affixes, and upload/rich-editor text; table headings, cells, summaries, filters, sorting, pagination, empty/loading/error states; modal/slide-over/notification text; infolist labels/values; and authentication/profile/showcase surfaces. This list is a minimum inventory, not a whitelist: the audit must also capture any other text rendered by the application. Where a target uses pseudo-elements, text-fill properties, SVG text, or a chart/editor renderer instead of inheriting CSS `color`, its actual rendering mechanism needs a verified control and preview/export mapping.

The canonical value is sparse and inherits global → component → variant → state. Every text target exposes effective value and source, independent light/dark values, and verified normal/hover/focus/active/selected/disabled states wherever applicable. Button foreground is separate from button background; icons are not implicitly recolored. Placeholder pseudo-elements and child labels use separately verified selectors. Native defaults, semantic badge/error colors, existing token references, unrelated state, and old themes remain unchanged unless explicitly overridden.

Preview uses the existing iframe bridge without reloads, network mutations, or raw CSS injection. Canonical JSON, migration, validation, autosave, history, reset, vanilla foreground export, and safe stale/invalid apply behavior remain authoritative. Purpose-built MCP discovery/read/preview/confirm/set/reset uses the same registry, resolver, validation, authorization, confirmation, and apply-time revalidation as the UI, with capability inventory and AI-client evidence. FTB-051 picker/palette controls and FTB-052 locks are reused when present without becoming hard blockers; FTB-031 contrast guidance remains separate and non-blocking.

Completion requires an exhaustive text-target coverage matrix across routes, overlays, states, and light/dark modes, linked to editor controls and real rendered/exported-color evidence. Automated coverage checks must fail for an uncovered in-scope text target. Newly discovered targets are added to the inventory and implemented within this feature; an unmapped/unsupported row remains an open acceptance gap, not a completed exclusion. Representative browser journeys supplement this matrix and do not replace full-inventory coverage.

**Tickets:** [FTB-056](./TICKETS.md#ftb-056), [GitHub #56](https://github.com/Azab-Inc/filament-theme-builder/issues/56)

<a id="builder-stylesheet-compliance"></a>
## 46. Builder stylesheet compliance

Every stylesheet under `builder/src/styles` follows [builder/src/styles/AGENTS.md](./builder/src/styles/AGENTS.md): Tailwind CSS v4 `@apply` for selector styling, one central token source, native nesting, no scattered literals, and preserved behavior, specificity, responsive states, and light/dark inheritance. The design and rollout are specified by [Builder Stylesheet Tailwind Compliance](./docs/superpowers/specs/2026-11-18-builder-stylesheet-tailwind-compliance-design.md) and its [implementation plan](./docs/superpowers/plans/2026-11-18-builder-stylesheet-tailwind-compliance.md).

The contract:

- `builder/src/styles/tokens.css` is the only `@theme` source and is imported first by `app.css`.
- Raw declarations are confined to `@theme`, `@utility`, custom-property definitions, and one documented `@layer base` reset block. No Preflight is introduced.
- Rules stay unlayered and in their existing import order; duplication is consolidated through `@utility`, not by relocating rules. `dashboard-first-editor.css` and `visual-prototype.css` split only as described in the design, with the original precedence preserved.
- Component-imported stylesheets that use `@apply` declare `@reference "../app.css";`.
- `!important` survives only in the documented `prefers-reduced-motion` allowlist.
- The builder design system remains separate from the user-generated Filament theme and the embedded demo preview. No builder rule may reach into the demo iframe.
- The exported user-theme format, registry, canonical theme state, and Filament runtime behavior are unchanged. Vanilla CSS remains the default export and Tailwind `@apply` remains a separate option.
- A permanent compliance guard test, computed-style Playwright assertions, and a five-mode, two-width screenshot matrix provide regression evidence.

**Tickets:** [FTB-076](./TICKETS.md#ftb-076), [FTB-077](./TICKETS.md#ftb-077), [FTB-078](./TICKETS.md#ftb-078), [FTB-079](./TICKETS.md#ftb-079), [FTB-080](./TICKETS.md#ftb-080), [FTB-081](./TICKETS.md#ftb-081), [FTB-082](./TICKETS.md#ftb-082), [FTB-083](./TICKETS.md#ftb-083)
