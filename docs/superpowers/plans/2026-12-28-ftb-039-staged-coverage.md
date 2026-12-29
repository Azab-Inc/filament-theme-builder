# FTB-039 staged implementation plan

- Issue: [#39](https://github.com/Azab-Inc/filament-theme-builder/issues/39) / `TICKETS.md#ftb-039`
- Baseline: `dev` at `7f6e44f`; target inventory frozen as the 134 IDs in `COVERAGE.md` (`test-results/ftb-039-inventory.md`).
- Approved preflight decisions: freeze the 134-ID inventory and acceptance-level model; extend the manifest/readiness gate with an explicit non-applicable disposition; execute as staged family slices.
- Current state: 0 supported / 79 partial / 55 missing; 0 verified / 129 open / 5 blocked / 0 not-applicable provisional levels.
- Status: **approved 2026-12-28; S0 (manifest/gate extension) in progress.**

## Slice order and ownership

Recommended serial order: **S0 → S1 → S2 → S3 → S4 → S5 → S6 → S7 → S8 → S9 → S10 → S11 → S12**. S2–S11 touch shared manifest/registry/catalog/COVERAGE files, so serialize writers; S0 must land before the first status promotion.

| Slice | Name | Targets | Missing | Partial | Proposed open | Proposed blocked |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| S0 | Manifest/gate extension and evidence contract | 0 | 0 | 0 | 0 | 0 |
| S1 | Widgets and charts closure | 12 | 6 | 6 | 8 | 4 |
| S2 | Layouts closure | 15 | 1 | 14 | 15 | 0 |
| S3 | Form controls and fields closure | 22 | 0 | 22 | 22 | 0 |
| S4 | Infolists closure | 8 | 1 | 7 | 7 | 1 |
| S5 | Tables: structure and cells closure | 13 | 8 | 5 | 13 | 0 |
| S6 | Tables: layouts, summaries and utilities closure | 14 | 14 | 0 | 14 | 0 |
| S7 | Actions and notifications closure | 13 | 7 | 6 | 13 | 0 |
| S8 | Support primitives: shared and alias candidates | 12 | 6 | 6 | 12 | 0 |
| S9 | Support primitives: feedback, layout and navigation | 9 | 5 | 4 | 9 | 0 |
| S10 | Panel shell and navigation closure | 8 | 2 | 6 | 8 | 0 |
| S11 | Pages, auth and profile closure | 8 | 5 | 3 | 8 | 0 |
| S12 | Final coverage closure and 1.0 readiness evidence | 0 | 0 | 0 | 0 | 0 |
| **Total** | **all manifest IDs** | **134** | **55** | **79** | **129** | **5** |

## Slice details

### S0 — Manifest/gate extension and evidence contract

- Targets (0): cross-cutting; no manifest IDs assigned
- Scope: Extend the manifest/readiness contract with an explicit approved non-applicable disposition (or approved equivalent), update parser/validator/gate/scripts/UI/MCP read and docs, and add a per-ID fixture/evidence guard. Keep the fixed 134-ID inventory unchanged.
- Decisions/dependencies: Concrete wire/contract representation (fourth status value vs separate disposition column; whether to bump manifest schema version), registryRefs rule for non-applicable rows, and objective-readiness semantics must be specified and approved before code.
- Primary seams: COVERAGE.md; builder/src/registry/coverage-manifest.md; scripts/coverage-check.mjs; builder/src/utils/coverage-manifest.ts; builder/src/registry/coverage-manifest-catalog.ts; builder/src/models/*; CoveragePanel.vue; coverage-manifest/mcp/boundaries specs; docs.
- Verification: A: coverage-check + manifest/component inventory units. B: builder type-check/build + coverage UI/MCP browser/MCP specs. C: scoped Stage C. No theme controls change, so no actual-client paid run unless MCP contract change requires it.

### S1 — Widgets and charts closure

- Targets (12): `widget.custom`, `dashboard.chart`, `dashboard.chart.series`, `dashboard.chart.axes`, `dashboard.chart.legend`, `dashboard.chart.tooltip`, `dashboard.stats`, `dashboard.stats.stat`, `dashboard.stats.sparkline`, `dashboard.table`, `account.widget`, `filament-info.widget`
- Scope: Close all 12 widget/chart rows: re-audit FTB-072–075 chart work, finish chart/stats/table/widget coverage, fixtures and evidence.
- Decisions/dependencies: Resolve chart entry scope: dashboard.chart, .series, .axes, .legend renderer/advanced-path representation and documented non-goals; decide whether remaining renderer options are non-applicable or required.
- Primary seams: chart controls/variants/fixtures catalogs; theme-registry catalog/widget entries; ChartAppearanceShowcase/ChartFixturesShowcase/DemoShowcaseDashboard; chart PHP/export/MCP parity; widget fixtures; screenshots.
- Verification: A: chart/registry/export/MCP units. B: PHP chart tests + demo build + Compose chart/showcase/visual regression specs. C: scoped Stage C including actual-client if chart MCP capability changes.

### S2 — Layouts closure

- Targets (15): `form.section`, `form.layout.callout`, `form.layout.empty-state`, `form.layout.fieldset`, `form.layout.flex`, `form.layout.form`, `form.layout.fused-group`, `form.layout.grid`, `form.layout.icon`, `form.layout.image`, `form.layout.text`, `form.layout.unordered-list`, `form.layout.tabs`, `form.layout.wizard`, `form.layout.actions`
- Scope: Close all 15 schema/layout rows, including the missing form.layout.flex entry, controls/variants/states, fixtures and evidence.
- Decisions/dependencies: None identified beyond per-row non-themable/identical justification review.
- Primary seams: theme-registry catalog layouts entries; FormsShowcase/InfolistsShowcase layouts; registry/export units; visual baselines.
- Verification: A: layout registry/export units. B: Compose forms/infolists/visual regression specs. C: scoped Stage C.

### S3 — Form controls and fields closure

- Targets (22): `form.control.text`, `form.control.textarea`, `form.control.select`, `form.control.checkbox`, `form.control.radio`, `form.control.toggle`, `form.control.toggle-buttons`, `form.control.checkbox-list`, `form.control.slider`, `form.control.color-picker`, `form.control.date`, `form.control.file-upload`, `form.control.key-value`, `form.control.repeater`, `form.control.builder`, `form.control.tags-input`, `form.control.code-editor`, `form.control.markdown-editor`, `form.control.rich-editor`, `form.control.modal-table-select`, `form.control.one-time-code`, `form.field`
- Scope: Close all 22 form control/field rows with verified controls, declared variants/states, real fixtures, light/dark and screenshot evidence. Split into 3a/3b if the implementation or review budget is exceeded.
- Decisions/dependencies: Review shared/alias selector ownership and install-source variant limits per row.
- Primary seams: theme-registry catalog forms entries; demo FormsShowcase/ProductEditorForm/CustomerContactForm/OrderStatusForm; PHP form fixtures; export/MCP units; screenshots.
- Verification: A: forms registry/export/MCP units. B: PHP + Compose forms/showcase/visual regression. C: scoped Stage C.

### S4 — Infolists closure

- Targets (8): `infolist.entry.text`, `infolist.entry.icon`, `infolist.entry.image`, `infolist.entry.color`, `infolist.entry.code`, `infolist.entry.key-value`, `infolist.entry.repeatable`, `infolist.layout.flex`
- Scope: Close all 8 infolist rows; implement fixture/controls/evidence or approved non-applicable disposition for infolist.entry.code.
- Decisions/dependencies: infolist.entry.code requires separate approval to add the Filament CodeEntry runtime dependency; otherwise document non-applicable/identical with installed-source evidence.
- Primary seams: theme-registry infolist entries; InfolistsShowcase; demo vendor dependency decision; export units; screenshots.
- Verification: A: infolist registry/export units. B: PHP + Compose infolists/showcase/visual regression. C: scoped Stage C.

### S5 — Tables: structure and cells closure

- Targets (13): `table.container`, `table.header`, `table.header-cell`, `table.row`, `table.cell`, `table.cell.text`, `table.cell.image`, `table.cell.icon`, `table.cell.color`, `table.cell.checkbox`, `table.cell.toggle`, `table.cell.select`, `table.cell.text-input`
- Scope: Close 13 table structure/cell rows, including 9 missing rows, with real showcase fixtures and verified theming/advanced paths.
- Decisions/dependencies: Confirm native markup/selector ownership for each cell type from vendored Filament source; no invented selectors.
- Primary seams: theme-registry table entries; TablesShowcase/InventoryTableFixture/OrdersTableFixture/RecentOrdersWidget; table export units; screenshots.
- Verification: A: table registry/export units. B: PHP + Compose tables/showcase/forced-state/visual regression. C: scoped Stage C.

### S6 — Tables: layouts, summaries and utilities closure

- Targets (14): `table.column.layout.split`, `table.column.layout.stack`, `table.column.layout.grid`, `table.column.layout.panel`, `table.summary.text`, `table.summary.icon-count`, `table.summary.range`, `table.summary.values`, `table.pagination`, `table.column-manager`, `table.empty-state`, `table.grouping`, `table.reordering`, `table.stacked-mobile`
- Scope: Close 14 table layout/summary/utility rows with real fixtures/states and evidence.
- Decisions/dependencies: Decide any identical/non-themable rows with source justification; ensure forced states remain deterministic.
- Primary seams: theme-registry table entries; TablesShowcase/fixtures; forced-state controls; visual regression.
- Verification: A: table registry/export units. B: PHP + Compose tables/showcase/forced-state/visual regression. C: scoped Stage C.

### S7 — Actions and notifications closure

- Targets (13): `action.button`, `action.link`, `action.icon-button`, `action.badge`, `action.group`, `action.dropdown`, `action.modal`, `action.confirmation`, `action.form`, `notification.container`, `notification.item`, `notification.database`, `notification.inline`
- Scope: Close all 9 action and 4 notification rows, including dropdowns, icon buttons, badges, inline/database notifications and modal variants.
- Decisions/dependencies: Review shared modal/confirmation ownership and notification forced states.
- Primary seams: theme-registry action/notification entries; ActionsShowcase/NotificationsShowcase; modal/state fixtures; export/MCP units; screenshots.
- Verification: A: action/notification registry/export/MCP units. B: PHP + Compose actions/notifications/forced-state/visual regression. C: scoped Stage C.

### S8 — Support primitives: shared and alias candidates

- Targets (12): `support.avatar`, `support.badge`, `support.breadcrumbs`, `support.button`, `support.callout`, `support.empty-state`, `support.fieldset`, `support.grid`, `support.icon-button`, `support.icon`, `support.input`, `support.link`
- Scope: Close 12 support primitive rows; resolve alias/identical relationships (for example support.button/action.button) with explicit owner-bound aliases or justification.
- Decisions/dependencies: Approve any visually identical/non-themable support rows and their manifest disposition; avoid duplicate ambiguous selector ownership.
- Primary seams: theme-registry support aliases/entries; validation/duplicate-selector guards; showcase fixtures; screenshots.
- Verification: A: registry/alias/export units. B: Compose showcase/visual regression. C: scoped Stage C.

### S9 — Support primitives: feedback, layout and navigation

- Targets (9): `support.dropdown`, `support.loading-indicator`, `support.loading-section`, `support.modal`, `support.pagination`, `support.section`, `support.tabs`, `support.toggle`, `support.tooltip`
- Scope: Close 9 support feedback/layout/navigation rows with real fixtures and states.
- Decisions/dependencies: Review shared aliases with existing action/form entries and any identical/non-applicable disposition.
- Primary seams: theme-registry support entries; showcase fixtures/forced states; screenshots.
- Verification: A: registry/export units. B: Compose showcase/forced-state/visual regression. C: scoped Stage C.

### S10 — Panel shell and navigation closure

- Targets (8): `panel.body`, `navigation.sidebar`, `navigation.sidebar-badge`, `navigation.topbar`, `navigation.user-menu`, `navigation.tenant-menu`, `navigation.theme-switcher`, `navigation.global-search`
- Scope: Close 8 panel shell/navigation rows with real fixtures, states, light/dark and screenshot evidence.
- Decisions/dependencies: navigation.tenant-menu needs a real tenancy fixture or approved non-applicable justification; navigation.theme-switcher needs verification/fixture in the installed demo or justification.
- Primary seams: theme-registry panel/navigation entries; AdminPanelProvider/ShowcaseSidebarNavigation/GlobalSearchSurface/ProfileMenuSurface/TenantSwitcherSurface; demo panel config; screenshots.
- Verification: A: registry/export units. B: PHP panel/showcase tests + Compose navigation/showcase/visual regression. C: scoped Stage C.

### S11 — Pages, auth and profile closure

- Targets (8): `navigation.login`, `navigation.auth.simple`, `page.header`, `page.sub-navigation`, `page.resource`, `page.relation-manager`, `navigation.profile`, `page.nested-resource`
- Scope: Close 8 page/auth/profile rows, including real registry coverage/evidence for Relation Managers and Nested Resources (historical demo evidence alone is insufficient).
- Decisions/dependencies: Confirm page layouts/selectors against installed Filament templates and choose CSS/advanced coverage without inventing selectors.
- Primary seams: theme-registry page/navigation entries; ShowcaseIndexPage/LoginSurface/ProfileMenuSurface/Resources; Login/auth pages; PHP resource tests; screenshots.
- Verification: A: registry/export units. B: PHP resource/auth tests + Compose login/navigation/nested-resource/visual regression. C: scoped Stage C.

### S12 — Final coverage closure and 1.0 readiness evidence

- Targets (0): cross-cutting; no manifest IDs assigned
- Scope: Update the final screenshot regression set, verify min/latest Filament versions, ensure the coverage manifest objectively indicates readiness under the approved disposition semantics, record evidence and independent review, synchronize trackers, and close FTB-039.
- Decisions/dependencies: Confirm final matrix/screenshots and whether any remaining non-applicable entries are approved; no new scope.
- Primary seams: COVERAGE.md/generated mirror; e2e/ftb-033 visual baselines + wiring; docs/verification/ftb-039.md; TICKETS.md/ISSUES.md/implementation-order.md; trackers.
- Verification: A: manifest/coverage/tracker checks. B: full browser/visual/MCP suite. C: scoped Stage C final handoff with independent review.

## Handling of approved decisions

1. **Inventory frozen:** all 134 IDs must remain; no ID additions/removals without separate approval. S0 preserves the exact inventory and adds disposition semantics only.
2. **Manifest/gate extension:** S0 will propose and implement the concrete representation for non-applicable entries. Because this changes the manifest contract, the representation (status value vs disposition column, schema-version bump, registryRefs/evidence rules, UI/MCP read shape, and gate readiness rule) must be approved in S0 before code.
3. **Chart scope:** S1 explicitly resolves `dashboard.chart*` renderer/advanced-path scope against the chart spec, including documented non-goals vs required contracts; their provisional blocked levels are not carried forward blindly.
4. **External decisions:** S4 `infolist.entry.code` dependency requires separate approval; S10 tenancy/theme-switcher fixtures or approved non-applicable justifications are gated before promotion.
5. **No parallel shared-file writers:** registry catalogs, `COVERAGE.md`, generated mirror, `TICKETS.md`, and screenshots are serialized by slice.

## Per-slice ID mapping

| Slice | Coverage IDs |
| --- | --- |
| S1 | `widget.custom`, `dashboard.chart`, `dashboard.chart.series`, `dashboard.chart.axes`, `dashboard.chart.legend`, `dashboard.chart.tooltip`, `dashboard.stats`, `dashboard.stats.stat`, `dashboard.stats.sparkline`, `dashboard.table`, `account.widget`, `filament-info.widget` |
| S2 | `form.section`, `form.layout.callout`, `form.layout.empty-state`, `form.layout.fieldset`, `form.layout.flex`, `form.layout.form`, `form.layout.fused-group`, `form.layout.grid`, `form.layout.icon`, `form.layout.image`, `form.layout.text`, `form.layout.unordered-list`, `form.layout.tabs`, `form.layout.wizard`, `form.layout.actions` |
| S3 | `form.control.text`, `form.control.textarea`, `form.control.select`, `form.control.checkbox`, `form.control.radio`, `form.control.toggle`, `form.control.toggle-buttons`, `form.control.checkbox-list`, `form.control.slider`, `form.control.color-picker`, `form.control.date`, `form.control.file-upload`, `form.control.key-value`, `form.control.repeater`, `form.control.builder`, `form.control.tags-input`, `form.control.code-editor`, `form.control.markdown-editor`, `form.control.rich-editor`, `form.control.modal-table-select`, `form.control.one-time-code`, `form.field` |
| S4 | `infolist.entry.text`, `infolist.entry.icon`, `infolist.entry.image`, `infolist.entry.color`, `infolist.entry.code`, `infolist.entry.key-value`, `infolist.entry.repeatable`, `infolist.layout.flex` |
| S5 | `table.container`, `table.header`, `table.header-cell`, `table.row`, `table.cell`, `table.cell.text`, `table.cell.image`, `table.cell.icon`, `table.cell.color`, `table.cell.checkbox`, `table.cell.toggle`, `table.cell.select`, `table.cell.text-input` |
| S6 | `table.column.layout.split`, `table.column.layout.stack`, `table.column.layout.grid`, `table.column.layout.panel`, `table.summary.text`, `table.summary.icon-count`, `table.summary.range`, `table.summary.values`, `table.pagination`, `table.column-manager`, `table.empty-state`, `table.grouping`, `table.reordering`, `table.stacked-mobile` |
| S7 | `action.button`, `action.link`, `action.icon-button`, `action.badge`, `action.group`, `action.dropdown`, `action.modal`, `action.confirmation`, `action.form`, `notification.container`, `notification.item`, `notification.database`, `notification.inline` |
| S8 | `support.avatar`, `support.badge`, `support.breadcrumbs`, `support.button`, `support.callout`, `support.empty-state`, `support.fieldset`, `support.grid`, `support.icon-button`, `support.icon`, `support.input`, `support.link` |
| S9 | `support.dropdown`, `support.loading-indicator`, `support.loading-section`, `support.modal`, `support.pagination`, `support.section`, `support.tabs`, `support.toggle`, `support.tooltip` |
| S10 | `panel.body`, `navigation.sidebar`, `navigation.sidebar-badge`, `navigation.topbar`, `navigation.user-menu`, `navigation.tenant-menu`, `navigation.theme-switcher`, `navigation.global-search` |
| S11 | `navigation.login`, `navigation.auth.simple`, `page.header`, `page.sub-navigation`, `page.resource`, `page.relation-manager`, `navigation.profile`, `page.nested-resource` |
