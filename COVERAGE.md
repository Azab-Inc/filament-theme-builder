# Filament theme coverage

## Filament visual coverage manifest

This table is the canonical source for the Filament 5.9 visual coverage ledger
and the objective 1.0 readiness gate. Status is conservative: `supported`
requires verified complete component, variant, and state coverage; `partial`
means at least one registry entry exists but full controls, variants, or states
remain missing; `missing` means no registry entry exists; `not-applicable` means an
approved non-themable or visually identical disposition with explicit
justification, and does not claim a themeable control surface. Showcase
references identify a relevant demo area, not proof of coverage. The historical
demo-panel record follows separately below; it is not part of the canonical
manifest or readiness gate.

- Manifest schema: `filament-visual-coverage`
- Minimum supported Filament: `5.9.0`
- Latest tested Filament: `5.9.0`

| Coverage ID | Family | Status | Registry references | Showcase references | Evidence / gap |
| --- | --- | --- | --- | --- | --- |
| `widget.custom` | widgets | supported | `widget.custom` | `phase-1` | Verified custom-view widget selector/color control and ShowcaseCustomWidget fixture with light/dark evidence; registry and dashboard tests pass. |
| `dashboard.chart` | widgets | supported | `dashboard.chart` | `dashboard.revenue-orders-chart`, `dashboard.stats` | Verified CSS sentinels, custom properties, renderer palettes/types, Inspector targets and PHP export from FTB-072–075; chart appearance/rendering/export evidence passes. |
| `dashboard.chart.series` | widgets | supported | `dashboard.chart` | `dashboard.revenue-orders-chart` | Verified renderer/advanced-path series palettes, Inspector series targets and PHP export from FTB-073–075; axis/legend display options are approved non-goals with no DOM selector claimed. |
| `dashboard.chart.axes` | widgets | supported | `dashboard.chart` | `dashboard.revenue-orders-chart` | Verified CSS/Inspector axes coverage; axis display and ticks are documented approved non-goal/limitation evidence with chart fixture coverage. |
| `dashboard.chart.legend` | widgets | supported | `dashboard.chart` | `dashboard.revenue-orders-chart` | Verified CSS swatch controls and chart.legend Inspector target; legend position and labels are documented approved non-goal/limitation evidence with chart fixture coverage. |
| `dashboard.chart.tooltip` | widgets | supported | `dashboard.chart` | `dashboard.revenue-orders-chart` | Verified tooltip CSS sentinels, geometry controls, chart.tooltip Inspector target and hover/disabled fixture evidence. |
| `dashboard.stats` | widgets | supported | `dashboard.stats` | `dashboard.stats` | Verified stats widget selector/color control and CommerceStatsOverviewWidget fixture with columns, heading and description evidence; tests pass. |
| `dashboard.stats.stat` | widgets | supported | `dashboard.stats.stat` | `dashboard.stats` | Verified stat-item selector/color control and deterministic CommerceStatsOverviewWidget fixture evidence. |
| `dashboard.stats.sparkline` | widgets | supported | `dashboard.stats.sparkline` | `dashboard.stats` | Verified sparkline CSS/custom-property controls and deterministic multi-sparkline fixture evidence with light/dark and screenshot coverage. |
| `dashboard.table` | widgets | supported | `dashboard.table` | `dashboard.recent-orders` | Verified dashboard table selector/color control and RecentOrdersWidget/LowStockWidget fixture evidence; table and export checks pass. |
| `account.widget` | widgets | supported | `account.widget` | `phase-1` | Verified account widget selector/color control and AdminPanelProvider AccountWidget fixture evidence; dashboard tests pass. |
| `filament-info.widget` | widgets | supported | `filament-info.widget` | `phase-1` | Verified Filament info widget selector/color control and DemoShowcaseDashboard fixture evidence; dashboard tests pass. |
| `form.section` | layouts | supported | `form.section` | `showcase.forms`, `showcase.infolists` | Verified section selector/color control and FormsShowcase fixture with contained, aside, compact, collapsible and header/footer evidence; light/dark checks pass. |
| `form.layout.callout` | layouts | supported | `form.layout.callout` | `showcase.forms`, `showcase.actions` | Verified callout selector/color control and FormsShowcase Callout fixture with color/action/footer evidence. |
| `form.layout.empty-state` | layouts | supported | `form.layout.empty-state` | `showcase.forms`, `showcase.states` | Verified empty-state selector/color control and FormsShowcase EmptyState fixture with footer/action evidence; light/dark checks pass. |
| `form.layout.fieldset` | layouts | supported | `form.layout.fieldset` | `showcase.forms` | Verified fieldset selector/color control and FormsShowcase Fieldset fixture evidence. |
| `form.layout.flex` | layouts | supported | `form.layout.flex` | `showcase.forms`, `showcase.infolists` | Verified flex layout selector/color control and ProductEditorForm Flex fixture evidence. |
| `form.layout.form` | layouts | supported | `form.layout.form` | `showcase.forms` | Verified schema-form selector/color control and FormsShowcase schema fixture evidence. |
| `form.layout.fused-group` | layouts | supported | `form.layout.fused-group` | `showcase.forms` | Verified fused-group selector/color control and ProductEditorForm FusedGroup fixture evidence. |
| `form.layout.grid` | layouts | supported | `form.layout.grid` | `showcase.forms` | Verified grid selector/color control and ProductEditorForm Grid fixture evidence. |
| `form.layout.icon` | layouts | supported | `form.layout.icon` | `showcase.forms` | Verified icon layout selector and ProductEditorForm Icon fixture evidence. |
| `form.layout.image` | layouts | supported | `form.layout.image` | `showcase.forms` | Verified image layout selector and ProductEditorForm Image fixture evidence. |
| `form.layout.text` | layouts | supported | `form.layout.text` | `showcase.forms`, `showcase.infolists` | Verified text layout selector/color control and ProductEditorForm Text fixture evidence. |
| `form.layout.unordered-list` | layouts | supported | `form.layout.unordered-list` | `showcase.forms`, `showcase.infolists` | Verified unordered-list selector/color control and ProductEditorForm UnorderedList fixture evidence. |
| `form.layout.tabs` | layouts | supported | `form.layout.tabs` | `showcase.forms` | Verified tab-label selector/color control and ProductEditorForm Tabs fixture with active state evidence. |
| `form.layout.wizard` | layouts | supported | `form.layout.wizard` | `showcase.forms` | Verified wizard label/description selector/color control and ProductEditorForm Wizard fixture with active/completed step evidence. |
| `form.layout.actions` | layouts | supported | `form.layout.actions` | `showcase.forms`, `showcase.actions` | Verified actions layout selector/color control and ProductEditorForm Actions fixture evidence. |
| `form.control.text` | forms | partial | `form.control.text` | `showcase.forms` | Registry entry `form.control.text` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.textarea` | forms | partial | `form.control.textarea` | `showcase.forms` | Registry entry `form.control.textarea` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.select` | forms | partial | `form.control.select` | `showcase.forms` | Registry entry `form.control.select` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.checkbox` | forms | partial | `form.control.checkbox` | `showcase.forms` | Registry entry `form.control.checkbox` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.radio` | forms | partial | `form.control.radio` | `showcase.forms` | Registry entry `form.control.radio` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.toggle` | forms | partial | `form.control.toggle` | `showcase.forms` | Registry entry `form.control.toggle` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.toggle-buttons` | forms | partial | `form.control.toggle-buttons` | `showcase.forms` | Registry entry `form.control.toggle-buttons` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.checkbox-list` | forms | partial | `form.control.checkbox-list` | `showcase.forms` | Registry entry `form.control.checkbox-list` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.slider` | forms | partial | `form.control.slider` | `showcase.forms` | Registry entry `form.control.slider` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.color-picker` | forms | partial | `form.control.color-picker` | `showcase.forms` | Registry entry `form.control.color-picker` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.date` | forms | partial | `form.control.date` | `showcase.forms` | Registry entry `form.control.date` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.file-upload` | forms | partial | `form.control.file-upload` | `showcase.forms` | Registry entry `form.control.file-upload` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.key-value` | forms | partial | `form.control.key-value` | `showcase.forms` | Registry entry `form.control.key-value` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.repeater` | forms | partial | `form.layout.repeater` | `showcase.forms` | Registry entry `form.layout.repeater` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.builder` | forms | partial | `form.control.builder` | `showcase.forms` | Registry entry `form.control.builder` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.tags-input` | forms | partial | `form.control.tags-input` | `showcase.forms` | Registry entry `form.control.tags-input` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.code-editor` | forms | partial | `form.control.code-editor` | `showcase.forms` | Registry entry `form.control.code-editor` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.markdown-editor` | forms | partial | `form.control.markdown-editor` | `showcase.forms` | Registry entry `form.control.markdown-editor` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.rich-editor` | forms | partial | `form.control.rich-editor` | `showcase.forms` | Registry entry `form.control.rich-editor` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.modal-table-select` | forms | partial | `form.control.modal-table-select` | `showcase.forms` | Registry entry `form.control.modal-table-select` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.control.one-time-code` | forms | partial | `form.control.one-time-code` | `showcase.forms` | Registry entry `form.control.one-time-code` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `form.field` | forms | partial | `form.field` | `showcase.forms` | Registry entry `form.field` provides selector/control coverage, but variants, states, and verification for the full spec surface remain incomplete. |
| `infolist.entry.text` | infolists | supported | `infolist.entry.text` | `showcase.infolists` | Verified infolist text selector/color control and InfolistsShowcase fixtures for size, weight, badge, bulleted, numeric and placeholder evidence. |
| `infolist.entry.icon` | infolists | supported | `infolist.entry.icon` | `showcase.infolists` | Verified infolist icon selector and InfolistsShowcase IconEntry boolean/color fixture evidence. |
| `infolist.entry.image` | infolists | supported | `infolist.entry.image` | `showcase.infolists` | Verified infolist image selector and InfolistsShowcase ImageEntry fixture evidence. |
| `infolist.entry.color` | infolists | supported | `infolist.entry.color` | `showcase.infolists` | Verified infolist color selector and InfolistsShowcase ColorEntry fixture evidence. |
| `infolist.entry.code` | infolists | supported | `infolist.entry.code` | `showcase.infolists` | Verified CodeEntry via approved phiki/phiki runtime, .fi-in-code selector/color control and InfolistsShowcase JSON fixture evidence. |
| `infolist.entry.key-value` | infolists | supported | `infolist.entry.key-value` | `showcase.infolists` | Verified key-value selectors/color control and InfolistsShowcase KeyValueEntry fixture evidence. |
| `infolist.entry.repeatable` | infolists | supported | `infolist.entry.repeatable` | `showcase.infolists` | Verified repeatable list/table selectors/color control and InfolistsShowcase fixtures evidence. |
| `infolist.layout.flex` | infolists | supported | `infolist.layout.flex` | `showcase.infolists` | Verified infolist flex selector/color control and InfolistsShowcase Flex fixture evidence. |
| `table.container` | tables | partial | `table.container` | `showcase.tables`, `dashboard.recent-orders` | Registry covers the table selector only; filters, header actions, width, loading state, and controls are incomplete. |
| `table.header` | tables | partial | `table.header` | `showcase.tables` | Registry covers the header selector and a color control; grouped variant and full verification are incomplete. |
| `table.header-cell` | tables | partial | `table.header-cell` | `showcase.tables` | Registry covers the header-cell selector and color control; sortable, wrap, alignment variants and states are incomplete. |
| `table.row` | tables | missing | none | `showcase.tables` | No registry entry for row selectors, clickable/selected/striped/collapsible variants, or hover/selected states. |
| `table.cell` | tables | missing | none | `showcase.tables` | No registry entry for table cell selectors, selection/search/summary variants, or alignment variants. |
| `table.cell.text` | tables | partial | `table.cell.text` | `showcase.tables` | Registry covers the text-cell selector and color control; text variants and states are incomplete. |
| `table.cell.image` | tables | partial | `table.cell.image` | `showcase.tables` | Registry covers the image selector only; circular/stacked/overlap variants and controls are incomplete. |
| `table.cell.icon` | tables | missing | none | `showcase.tables` | No registry entry for icon cells, color/line-break variants, or controls. |
| `table.cell.color` | tables | missing | none | `showcase.tables` | No registry entry for color cells or controls. |
| `table.cell.checkbox` | tables | missing | none | `showcase.tables`, `showcase.forms` | No registry entry for table checkbox cells or checked/disabled states. |
| `table.cell.toggle` | tables | missing | none | `showcase.tables`, `showcase.forms` | No registry entry for table toggle cells or on/off states. |
| `table.cell.select` | tables | missing | none | `showcase.tables`, `showcase.forms` | No registry entry for table select cells or focus state. |
| `table.cell.text-input` | tables | missing | none | `showcase.tables`, `showcase.forms` | No registry entry for table text-input cells or focus state. |
| `table.column.layout.split` | tables | missing | none | `showcase.tables` | No registry entry for split column layout or responsive variants. |
| `table.column.layout.stack` | tables | missing | none | `showcase.tables` | No registry entry for stacked column layout or alignment variants. |
| `table.column.layout.grid` | tables | missing | none | `showcase.tables` | No registry entry for table column grid layout or responsive variants. |
| `table.column.layout.panel` | tables | missing | none | `showcase.tables` | No registry entry for table panel layout. |
| `table.summary.text` | tables | missing | none | `showcase.tables` | No registry entry for summary text rows/cells. |
| `table.summary.icon-count` | tables | missing | none | `showcase.tables` | No registry entry for summary icon-count cells or color control. |
| `table.summary.range` | tables | missing | none | `showcase.tables` | No registry entry for summary range cells. |
| `table.summary.values` | tables | missing | none | `showcase.tables` | No registry entry for summary values cells or bulleted variant. |
| `table.pagination` | tables | missing | none | `showcase.tables` | No registry entry for pagination or compact/active/disabled states. |
| `table.column-manager` | tables | missing | none | `showcase.tables` | No registry entry for the column manager or open state. |
| `table.empty-state` | tables | missing | none | `showcase.tables` | No registry entry for table empty state or contained/compact variants. |
| `table.grouping` | tables | missing | none | `showcase.tables` | No registry entry for grouped table headers/rows. |
| `table.reordering` | tables | missing | none | `showcase.tables` | No registry entry for table reordering or dragging state. |
| `table.stacked-mobile` | tables | missing | none | `showcase.tables` | No registry entry for stacked-on-mobile tables. |
| `action.button` | actions | partial | `action.button` | `showcase.actions`, `showcase.forms` | Registry covers the base button selector and color controls; many color, size, icon-only, link, variant, and state combinations remain incomplete. |
| `action.link` | actions | missing | none | `showcase.actions` | No registry entry for link action variants or states. |
| `action.icon-button` | actions | missing | none | `showcase.actions` | No registry entry for icon-only action buttons. |
| `action.badge` | actions | missing | none | `showcase.actions`, `showcase.notifications` | No registry entry for badge variants, icon/delete options, or states. |
| `action.group` | actions | partial | `action.group` | `showcase.actions` | Registry covers the action group selector only; alignment, wrapped, sticky, vertical variants, and controls are incomplete. |
| `action.dropdown` | actions | missing | none | `showcase.actions`, `showcase.navigation` | No dedicated registry entry for dropdown containers or open/closed states. |
| `action.modal` | actions | partial | `modal.window` | `showcase.actions` | Registry has the modal entry; widths, slide-over, sticky regions, states, and complete controls remain incomplete. |
| `action.confirmation` | actions | partial | `modal.window` | `showcase.actions` | Registry has the modal entry but no dedicated confirmation variant or complete state coverage. |
| `action.form` | actions | missing | none | `showcase.actions`, `showcase.forms` | No registry entry for form-in-modal actions or submitting state. |
| `notification.container` | notifications | partial | `notification.container` | `showcase.notifications`, `showcase.states` | Registry covers the container selector and color control; position variants and complete state verification remain incomplete. |
| `notification.item` | notifications | partial | `notification.item` | `showcase.notifications`, `showcase.states` | Registry covers the item selector and controls; danger/warning/info, icon/action/date variants, and all states remain incomplete. |
| `notification.database` | notifications | missing | none | `showcase.notifications` | No registry entry for database notification surfaces or unread/read states. |
| `notification.inline` | notifications | missing | none | `showcase.notifications` | No registry entry for inline notification surfaces. |
| `support.avatar` | support | missing | none | `showcase.navigation`, `showcase.infolists` | No registry entry for avatar surfaces or circular/size variants. |
| `support.badge` | support | missing | none | `showcase.actions`, `showcase.notifications` | No registry entry for semantic badge surfaces despite a partial spec classification. |
| `support.breadcrumbs` | support | missing | none | `showcase.navigation` | No registry entry for breadcrumbs or direction variants. |
| `support.button` | support | partial | `action.button` | `showcase.actions`, `showcase.forms` | Semantic button surface reuses the partial action-button registry entry; complete sizes and states remain missing. |
| `support.callout` | support | partial | `form.layout.callout` | `showcase.forms`, `showcase.actions` | Registry covers the shared callout selector only; color/icon/footer variants and controls remain incomplete. |
| `support.dropdown` | support | missing | none | `showcase.actions`, `showcase.navigation` | No dedicated registry entry for dropdown surfaces or open/closed states. |
| `support.empty-state` | support | partial | `form.layout.empty-state` | `showcase.forms`, `showcase.states` | Registry covers shared empty-state selectors only; contained/compact/color variants and controls remain incomplete. |
| `support.fieldset` | support | partial | `form.layout.fieldset` | `showcase.forms` | Registry covers shared fieldset selectors only; contained/label variants and controls remain incomplete. |
| `support.grid` | support | partial | `form.layout.grid` | `showcase.forms` | Registry covers one shared grid selector only; direction/responsive variants and controls remain incomplete. |
| `support.icon-button` | support | missing | none | `showcase.actions` | No registry entry for icon-button surfaces. |
| `support.icon` | support | missing | none | `showcase.forms`, `showcase.infolists`, `showcase.navigation` | No registry entry for icon primitives or size/color variants. |
| `support.input` | support | partial | `form.control.text` | `showcase.forms` | Registry covers some text-input selectors; the `.fi-input-wrp` root, prefix/suffix/inline variants, and states remain incomplete. |
| `support.link` | support | missing | none | `showcase.actions` | No registry entry for link primitives or variants. |
| `support.loading-indicator` | support | missing | none | `showcase.tables`, `showcase.actions` | No registry entry for loading indicator surfaces. |
| `support.loading-section` | support | missing | none | `showcase.tables`, `showcase.actions` | No registry entry for loading section surfaces. |
| `support.modal` | support | partial | `modal.window` | `showcase.actions` | The shared modal entry is registered, but complete modal variants, states, and controls remain incomplete. |
| `support.pagination` | support | missing | none | `showcase.tables` | No registry entry for pagination primitives or states. |
| `support.section` | support | partial | `form.section` | `showcase.forms`, `showcase.infolists` | Shared section entry covers only heading/description selectors; root variants, collapsed state, and controls remain incomplete. |
| `support.tabs` | support | partial | `form.layout.tabs` | `showcase.forms` | Registry covers tab-label selectors only; contained/vertical variants, active state, and controls remain incomplete. |
| `support.toggle` | support | partial | `form.control.toggle` | `showcase.forms` | Shared toggle entry covers selectors and color control; on/off/disabled states and complete variant verification remain incomplete. |
| `support.tooltip` | support | missing | none | `showcase.actions`, `showcase.navigation` | No registry entry for tooltip surfaces or visible state. |
| `panel.body` | panel | missing | none | `phase-1`, `showcase.navigation` | No registry entry for body layout/topbar/sidebar variants or light/dark states. |
| `navigation.sidebar` | panel | partial | `navigation.sidebar` | `showcase.navigation` | Registry has the sidebar root selector; grouped/collapsible/active-child/badge variants and states remain incomplete. |
| `navigation.sidebar-badge` | panel | partial | `navigation.sidebar-badge` | `showcase.navigation` | Registry covers the sidebar badge container selector only; color variants and controls remain incomplete. |
| `navigation.topbar` | panel | partial | `navigation.topbar` | `showcase.navigation`, `phase-1` | Registry covers the topbar root selector; groups, start/end, active/hover, and controls remain incomplete. |
| `navigation.user-menu` | panel | partial | `navigation.profile-menu` | `showcase.navigation` | The navigation.profile capability shares this trigger/item surface; the user-menu open state remains incomplete. |
| `navigation.tenant-menu` | panel | partial | `navigation.tenant-switcher` | `showcase.navigation` | No real tenancy, open state, or complete controls are covered. |
| `navigation.theme-switcher` | panel | missing | none | `showcase.navigation` | No registry entry for theme switcher surfaces or light/dark/system states. |
| `navigation.global-search` | panel | partial | `navigation.global-search` | `showcase.navigation` | Registry covers the search input; groups, actions, no-results, loading/empty/open states, and controls remain incomplete. |
| `navigation.login` | panel | partial | `navigation.login` | `showcase.navigation` | Registry covers simple header selectors and a color control; login layout, invalid state, and complete controls remain incomplete. |
| `navigation.auth.simple` | panel | partial | `navigation.login` | `showcase.navigation` | Only simple header selectors are registered; register/reset/verification/profile flows and states are incomplete. |
| `page.header` | panel | missing | none | `showcase.navigation`, `phase-1` | No registry entry for page header layouts or actions. |
| `page.sub-navigation` | panel | missing | none | `showcase.navigation` | No registry entry for sub-navigation sidebar, tabs, or dropdown variants. |
| `page.resource` | panel | missing | none | `showcase.navigation`, `relation-manager`, `nested-resource` | No registry entry for resource page list/create/edit/view/manage-related layouts. |
| `page.relation-manager` | panel | missing | none | `relation-manager` | No registry entry for Relation Manager tabs/tables; historical demo evidence is recorded separately below and does not substitute for registry coverage. |
| `navigation.profile` | panel | partial | `navigation.profile-menu` | `showcase.navigation` | Profile capability maps to the profile-menu entry; trigger/item selectors exist, while authenticated profile surfaces and controls remain incomplete. |
| `page.nested-resource` | panel | missing | none | `nested-resource` | No registry entry for Nested Resource parent-scoped pages; historical demo evidence is recorded separately below and does not substitute for registry coverage. |

## Historical demo-panel coverage record

This section preserves the earlier demo-panel coverage record for reference. It
is supporting historical evidence only, not the complete first-party Filament
visual coverage gate described by FTB-032/039; the canonical manifest table
above is the source of truth.

## Domain and resource coverage

The schema/model/relationship contract covers the 17 SPECS §14 entities plus
their pivots and polymorphic notes. `EcommerceSchemaTest`,
`EcommerceRelationshipsTest`, and `EcommerceSeedTest` cover table existence,
foreign-key behavior, both-side relation resolution, factories, fixed business
keys, deterministic dates, and idempotent seeding.

## Core resources

The demo panel exposes the 17 Task 5 entity resources: customers, addresses,
products, categories, product variants, tags, reviews, orders, order items,
payments, refunds, shipments, order status histories, inventory, suppliers,
discounts, and notes. Their list/create/edit/view surfaces are covered by
`EntityResourcesTest`.

## Relation-manager coverage

Identifier: `relation-manager`

- Customer: addresses, orders, and reviews manager tabs and seeded tables.
- Product: variants, categories, and tags manager tabs and seeded tables.
- Categories and tags: searchable tables, filters, attach, detach, and bulk
  detach actions; tests verify pivot changes without deleting either record.
- Customer orders: associate and dissociate actions; tests verify the foreign
  key transitions and preserve the customer and other related records.
- Livewire renders seeded table records for all six managers, not only the
  parent tabs.
- Playwright performs category and tag detach/attach cycles, verifies modal
  and table mutation states, and checks all Customer manager tables.

## Nested-resource coverage

Identifier: `nested-resource`

- `Orders/Resources/OrderItems/OrderItemResource` uses Filament 5's dedicated
  `BelongsToParent` nested-resource convention and explicit `items` parent
  relationship.
- Full-page parent-scoped order-item list/create/edit/view routes are covered.
- Nested forms omit `order_id`; Livewire tests cover forced parent creation,
  attempted reparenting, update/delete, view rendering, and cross-parent route
  rejection. Playwright covers the nested table and view route.

## Public and navigation coverage

- `FilamentPanelTest` covers the public dashboard, login contract, seeded
  credentials, authenticated profile, and logout behavior.
- `EntityResourcesTest` covers the four CRUD surfaces for every entity and the
  Catalog/Sales/Customers/Operations navigation groups.
- `e2e/demo-panel.spec.ts` covers public navigation, product/order presentation,
  customer/product manager tabs, attach/detach, and nested order-item pages.
- `e2e/smoke.spec.ts` covers the builder iframe, public panel, login/logout,
  preview message origin filtering, and Compose gateway/API/asset behavior.

## FTB-007 semantic Inspector coverage

Identifier: `ftb-007-inspector`

- The builder keeps the iframe URL and normal preview navigation intact while
  Inspector mode is toggled.
- The bridge emits temporary/selected outlines and safe selector evidence;
  ancestor selector chains preserve mapped controls such as the Product name
  input without weakening origin, source, or protocol validation.
- The builder accepts only versioned messages from the current iframe and exact
  preview origin, resolves mapped controls to canonical editor breadcrumbs,
  preserves bridge breadcrumbs for selector-only matches, and scrolls only the
  mapped editor target.
- Evidence: `builder/src/__tests__/App.spec.ts`,
  `builder/src/__tests__/inspector-protocol.spec.ts`,
  `e2e/ftb-007-inspector.spec.ts`, `e2e/ftb-007-bridge.spec.ts`, and
  `demo/tests/Feature/PreviewInspectorBridgeTest.php`.

## FTB-008 raw Inspector and FTB-004 vanilla CSS coverage

Identifier: `ftb-008-raw-inspector` / `ftb-004-vanilla-css`
Capability inventory identifier: `preview.raw-inspector`.

- V4 canonical state stores typed `rawOverrides` separately from semantic
  registry overrides; migration, validation, persistence, history, reset, and
  JSON round-trip are covered by `raw-overrides.spec.ts`, `theme-state.spec.ts`,
  and `theme-serialization.spec.ts`.
- Selector proposals prefer stable single `.fi-*` classes, classify compound
  or stateful selectors as fragile, and reject structural/unsafe selectors.
- The Advanced Inspector exposes the editable selector and complete typed
  visual property allowlist beside Semantic controls. Representative live
  effects, no-reload/no-non-GET behavior, fragile warnings, and CSS download
  action are covered by `e2e/ftb-008-raw-inspector.spec.ts`.
- `vanilla-css-export.spec.ts` covers attribution, readable minimal output,
  explicit-only foundations, every currently supported semantic override,
  explicit rejection of unsupported semantic mappings, deterministic section /
  rule / property ordering, and raw rules. `App.spec.ts` verifies actual
  clipboard and Blob download payloads, including canonical JSON
  `rawOverrides`; `theme-state.spec.ts` verifies raw reload, complete reset,
  and rejected selector renames without stale state.
- The preview bridge mirrors the TypeScript raw allowlist and semantic
  mappings. `raw-overrides.spec.ts` and `PreviewInspectorBridgeTest` enforce
  allowlist parity; Compose Playwright executes rejection of unsafe selectors,
  unsafe values, and duplicate selectors, valid raw ordering, and applies the
  downloaded CSS to a clean Filament fixture whose primary/raw computed styles
  match the preview.
- Final remediation evidence (2026-10-14): the recorded full Compose Playwright
  result was 83 passed, 1 known unrelated `entity-resource-smoke` failure, and
  3 explicitly skipped. A subsequent rerun in the same environment passed 84
  tests with 3 skipped, including the previously failing smoke test; no FTB-004
  or FTB-008 test failed. The full PHP suite passed 169 tests / 1,633
  assertions; Pint passed 296 files; PHPStan passed 265 files;
  `/api/health` returned `{"status":"ok"}`.
- FTB-024 fully-explicit export and FTB-025 Tailwind export remain deferred.

## FTB-027 upload safety coverage

Identifier: `ftb-027-upload-safety`

- `TemporaryUploadStorageTest` covers all four allowed MIME/extension pairs,
  rejected PHP/SVG/executable pairs, the 5 MB service boundary, anonymous
  owner quota, oldest-first global purge, generated private paths, and file
  permissions using real temporary files.
- `MaintenanceConfigurationTest` asserts the production defaults of 5 MB per
  file, 25 MB per anonymous owner, 500 MB global storage, 400 MB cleanup
  target, and the private default root.
- `FilamentPanelTest` proves the anonymous upload fixture is public while the
  broader forms showcase remains protected.
- `e2e/demo-showcase.spec.ts` covers invalid MIME feedback and, on the explicit
  test-safe Compose limits, anonymous quota and oversized-file UI errors.

Relation Managers and Nested Resources are deliberately recorded as separate
categories above; neither substitutes for a core entity resource.

## Phase 1 and demo-showcase coverage contract

The showcase identity is independent. The official demo is research inspiration
only; do not copy its identity, branding, content, or presentation. The sequence
Phase 1 → FTB-011 → … → FTB-018 is prose delivery order, not a set of additional
hard dependency blockers; the dependency graph in TICKETS.md defines blockers.
Phase 1 owns the branded existing dashboard shell, four commerce widgets,
resource icons, and representative badges. FTB-015 later owns the Showcase
navigation/index, search/profile/authentication/tenant surfaces and integrates
(does not duplicate) Phase 1 widgets/navigation. Stable IDs below are the source
identifiers for fixtures and tests; they do not claim that planned showcase
coverage has already shipped. FTB-009A/B/010 are done and provide the demo
domain, resources, and relationship workflows.

| Stable ID | Status | Route/page/widget | Visual distinction | Data source | Forced-state support | Corresponding test |
| --- | --- | --- | --- | --- | --- | --- |
| `phase-1` | implemented | `DemoShowcaseDashboard`, `ResourceIconSet`, `RepresentativeBadgeSet` | Branded existing dashboard shell, resource icons, representative badges | Deterministic demo seed | Dashboard presentation only | `DashboardShowcaseTest`; `e2e/demo-showcase.spec.ts`; `DemoShowcaseCapabilityInventoryTest` |
| `dashboard.stats` | implemented | `CommerceStatsOverviewWidget` | Value, label, icon, trend and representative status badge | Seeded orders/products/inventory | Values fixed by deterministic seed | `DashboardShowcaseTest`; `e2e/demo-showcase.spec.ts`; registry selector E2E |
| `dashboard.revenue-orders-chart` | implemented | `RevenueOrdersChartWidget` | Series, axes, legend, tooltips | Seeded order totals and dates | Deterministic seeded chart period | `DashboardShowcaseTest`; `e2e/demo-showcase.spec.ts`; registry selector E2E |
| `dashboard.recent-orders` | implemented | `RecentOrdersWidget` | Compact table with status and money columns | Seeded orders and customers | Seeded result set | `DashboardShowcaseTest`; `e2e/demo-showcase.spec.ts` |
| `dashboard.low-stock` | implemented | `LowStockWidget` | Threshold/status badge presentation | Seeded inventory and products | Seeded low-stock rows | `DashboardShowcaseTest`; `e2e/demo-showcase.spec.ts` |
| `showcase.forms` | implemented | `/demo/admin/forms-showcase` (`ShowcaseFormsPage`, implemented as `FormsShowcase`) | Named product, customer, and order schemas with distinct Section/grid, Fieldset/Grid, Wizard, Tabs, Repeater, Radio, ToggleButtons, and exhaustive vendor-backed Filament 5.9 form/schema registry surfaces; native text, price, select, toggle, date, private local image representation, address/contact, nested contact, and status validation controls | Fixed non-persisting fixture data | Filled, disabled, optional-null, server-validation, nested validation, long-text, and keyboard-focus behavior in the native page; forced-state controls remain FTB-016 scope | `FormsShowcaseTest`; `e2e/demo-showcase.spec.ts` (`forms and schemas`); `builder/src/__tests__/theme-registry.spec.ts` |
| `showcase.tables` | implemented | `ShowcaseTablesPage` → `/demo/admin/tables-showcase` (`TablesShowcase`) | Responsive native product table with image/text/badge/icon columns, grouping, summaries, controls, safe read-only actions, and verified density spacing | Seeded demo products with order counts and nullable supplier/image relationships | Empty, loading, invalid-filter, missing-related-data, long-name, selected-row reset, and Compact/Default/Spacious density preview | `TablesShowcaseTest`; `e2e/demo-showcase.spec.ts` (`tables`); `e2e/theme-foundations.spec.ts` (`native ... table density`) |
| `showcase.infolists` | implemented | `/demo/admin/infolists-showcase` (`InfolistsShowcase`) | Read-only customer profile, order and product details; text/image/icon/badge/color/key-value entries, rich text, repeatable list/table entries and bullet lists, Fieldset/Tabs/Flex layouts | Seeded customer, order, and product records with fixed presentation values | Seeded representative values; nullable image/supplier/customer/variant and empty relationship labels; no forced-state controls | `InfolistsShowcaseTest`; `e2e/demo-showcase.spec.ts` (`infolists showcase`); `e2e/theme-foundations.spec.ts` (real infolist light/dark/foundation response) |
| `showcase.actions` | implemented | `ShowcaseActionsPage` | Order/product actions, grouped actions, destructive confirmation, representative small/large modals, forms, headers, footers, and native loading | Fixed non-production fixture records; callbacks do not mutate records | `force_modal=delete-product|order-status` is presentation-only; FTB-016 owns broader state controls | `ActionsShowcaseTest`; `e2e/demo-showcase.spec.ts` (native variants, modal semantics, loading, forced modal) |
| `showcase.notifications` | implemented | `OrderStatusNotification`, `InventoryWarningNotification`, `ActionFailureNotification` | Success/warning/danger styles with persistent, duration, and action-footer layouts | Fixed message payloads | `force_notification=order-status|inventory-warning|action-failure` is presentation-only; no persistence | `ActionsShowcaseTest`; `e2e/demo-showcase.spec.ts` (native statuses, layout, forced notification) |
| `showcase.navigation` | implemented | `ShowcaseIndexPage`, `ShowcaseSidebarNavigation`, `GlobalSearchSurface`, `ProfileMenuSurface`, `LoginSurface`, `TenantSwitcherSurface` | Search, profile/auth, controlled tenant surface; reuse Phase 1 navigation/widgets | Panel configuration and fixed showcase identity | Active/collapsed/search UI presentation; tenant fixture is presentation-only | `NavigationShowcaseTest`; `e2e/demo-showcase.spec.ts`; `e2e/theme-registry-selectors.spec.ts` |
| `showcase.states` | implemented | `/demo/admin/states-showcase` (`ShowcaseStateControls`) | Form validation/focus, table empty/loading/selected-row, action loading, open modal, visible notification, hover, and disabled state surfaces | Request-scoped allowlisted controls over existing seeded fixtures; no record mutation | `ShowcaseState` accepts only named identifiers, resets to default, exposes inspector semantic breadcrumbs, and demonstrates inherited/state-level theme values | `ForcedStateTest`; `e2e/demo-showcase.spec.ts` (`forced state showcase`) |
| `panel.icons` | implemented | `IconPackConfiguration`, `SemanticResourceIconOverrides`, `IconConfiguration` | Heroicons default/solid/mini packs, semantic resource overrides, reset, JSON persistence, and PanelProvider PHP export | Theme JSON plus explicit PanelProvider `->icons()` configuration | Immediate rendered SVG preview attributes; no CSS substitution for runtime configuration | `builder/src/__tests__/icon-configuration.spec.ts`; `builder/src/__tests__/icon-export.spec.ts`; `builder/src/__tests__/theme-state.spec.ts`; `demo/tests/Feature/Filament/IconConfigurationTest.php`; `e2e/theme-icons.spec.ts` |
| `panel.branding` | implemented | `PanelBrandingSettings`, `PanelBrandingUploadController`, `AdminPanelProvider` | App name, light/dark logos, favicon, logo height, typography, content width/sidebar behavior | Theme plus validated temporary upload references and PanelProvider/runtime config | CSS preview or controlled runtime reload | `builder/src/__tests__/panel-branding.spec.ts`; `demo/tests/Feature/Filament/PanelBrandingTest.php`; `demo/tests/Feature/Uploads/BrandingUploadTest.php`; `e2e/ftb-018-branding.spec.ts` |
| `relation-manager` | implemented | Relation Manager tabs and seeded tables | Relation Manager tabs/tables across Customer and Product resources | Deterministic demo seed | Seeded table rows; attach, detach, associate, and dissociate | Relation-manager coverage section; `e2e/demo-panel.spec.ts` |
| `nested-resource` | implemented | Nested Resource parent-scoped pages | Parent-scoped resource pages using the `BelongsToParent` nested-resource convention | Deterministic demo seed | Seeded nested order-item pages | Nested-resource coverage section; `e2e/demo-panel.spec.ts` |

### Named showcase fixtures

- **Phase 1/dashboard:** `DemoShowcaseDashboard` composes exactly four commerce
  widgets: `CommerceStatsOverviewWidget`, `RevenueOrdersChartWidget`,
  `RecentOrdersWidget`, and `LowStockWidget`. `ResourceIconSet` and
  `RepresentativeBadgeSet` are part of this phase's shell contract.
- **FTB-011 forms:** `ShowcaseFormsPage` (implemented as `FormsShowcase`) provides named `ProductEditorForm`,
  `CustomerContactForm`, and `OrderStatusForm` fixtures. `ProductEditorForm`
  demonstrates distinct native `SectionGridLayout`, `FieldsetGridLayout`, `WizardStepsLayout`,
  `TabbedFormLayout`, `RepeaterContactLayout`, `RadioContactControl`, and
  `ToggleButtonsStatusControl` surfaces; its image representation is private local storage restricted to
  JPEG/PNG and submissions are not persisted. The FTB-006 semantic
  registry/inheritance remains partial for native themability, with the Product
  name text input as the single verified editable target. `form.product-name`
  maps `.fi-input-wrp` to `background-color`; Global → Component → State
  (focus-within) inheritance, reset-to-inherit, forged-scope
  rejection, and foundation preservation are covered by the builder unit tests
  and the Compose Playwright forms acceptance test. The registry also covers
  every visually distinct Filament 5.9 vendor/runtime surface with a distinct
  CSS root: Builder, Checkbox, CheckboxList, CodeEditor, ColorPicker, KeyValue,
  MarkdownEditor, ModalTableSelect, OneTimeCodeInput, RichEditor, Slider,
  TagsInput, Actions, Callout, EmptyState, Form, FusedGroup, Icon, Image, Text,
  UnorderedList, Tabs, and Wizard. Date/time and select subclasses share entries
  when their runtime markup is identical; non-visual/runtime-only components are
  intentionally excluded rather than duplicated. No forced-state control is
  claimed.

Builder registry evidence (2026-10-12): shared targets are
`form.section` (`.fi-section`), `form.field` (`.fi-fo-field`),
`form.control.text` (`.fi-fo-text-input`, `.fi-fo-text-input .fi-input`),
`form.control.select` (`.fi-fo-select`, `.fi-select-input`),
`form.control.toggle` (`.fi-fo-toggle`, `.fi-toggle`),
`form.control.date` (`.fi-fo-date-time-picker`),
`form.control.textarea` (`.fi-fo-textarea`),
`form.control.file-upload` (`.fi-fo-file-upload`),
`form.layout.wizard` (`.fi-sc-wizard`, `.fi-sc-wizard-header-step-btn`,
`.fi-sc-wizard-step`), `form.layout.tabs` (`.fi-tabs`, `.fi-tabs-item`),
`form.control.radio` (`.fi-fo-radio`, `.fi-radio-input`),
`form.control.toggle-buttons` (`.fi-fo-toggle-buttons`, `.fi-fo-toggle-buttons-input`),
`form.layout.fieldset` (`.fi-fieldset`), `form.layout.form` (`.fi-sc-form`),
`form.layout.fused-group` (`.fi-sc-fused-group`), `form.layout.grid`
(`.fi-grid`), `form.layout.icon` (`.fi-sc-icon`), `form.layout.image`
(`.fi-sc-image`), `form.layout.repeater` (`.fi-fo-repeater`),
`form.layout.text` (`.fi-sc-text`), `form.layout.unordered-list`
(`.fi-sc-unordered-list`), `form.layout.actions` (`.fi-sc-actions`),
`form.layout.callout` (`.fi-callout`, `.fi-sc-callout`), and
`form.layout.empty-state` (`.fi-empty-state`, `.fi-sc-empty-state`). Controls
also include Builder, Checkbox, CheckboxList, CodeEditor, ColorPicker, KeyValue,
MarkdownEditor, ModalTableSelect, OneTimeCodeInput, RichEditor, Slider, and
TagsInput roots from the installed Filament vendor source.
Selectors were verified against the running demo's Filament `v5.9.0` markup by
role/label/context assertions in `e2e/demo-showcase.spec.ts`; registry and
lookup evidence are in `builder/src/__tests__/theme-registry.spec.ts`. These
  production form entries are selector-only coverage: they intentionally expose
  empty controls and only verified states because no native Filament theme control
mapping has been proven. Resolver/reset/parent-change behavior uses the
separate `form.test.fixture` in `builder/src/__tests__/theme-resolver.spec.ts`;
that deterministic fixture remains test-only; the Product name target is the
only production control mapping. Fixture names remain evidence only; no
forced-state controls are claimed.
- **FTB-012 tables:** `TablesShowcase` provides a compact read-only
  `ProductsTableFixture` backed by deterministic seeded products and order
  counts, plus native `OrdersTableFixture` and `InventoryTableFixture` widgets.
  The fixtures own search/sort/filter/group/pagination/summary/column-toggle,
  selection/bulk-action, row-action, isolated reorder, responsive,
  empty/loading, and missing relationship/image samples without duplicating
  CRUD. Compose Playwright verified Filament 5.9 table spacing selectors are
  `.fi-ta`, `.fi-ta-ctn`, `.fi-ta-header`, `.fi-ta-header-cell`, `.fi-ta-row`,
  `.fi-ta-cell`, `.fi-ta-text`, `.fi-ta-icon`, and `.fi-ta-image`; the bridge
  maps only `.fi-ta-header`, `.fi-ta-header-cell`, `.fi-ta-text`,
  `.fi-ta-icon`, `.fi-ta-image`, and `.fi-ta-cell.fi-ta-selection-cell`.
  Compact/Default/Spacious changes are measured on the native Products,
  Orders, and Inventory fixtures in `e2e/theme-foundations.spec.ts` without
  reloads or non-GET requests. No global Filament density variable is claimed.
- **FTB-085/086 border ownership:** the verified border catalog is limited to
  `table.header` → `.fi-ta-header`, `table.container` → `.fi-ta-ctn`,
  `form.product-name` → `.fi-input-wrp`, `surface.section` → `.fi-section`,
  and `surface.card` → `.fi-ta-ctn`. The product-name target supports the
  global wrapper, component `form` wrapper, hover wrapper, and focus wrapper
  `:focus-within` state; no variant selector is advertised because the running
  fixture exposes no verified variant class. Physical border rules remain active
  during focus; ring suppression is emitted separately. Raw dark-only values
  inherit only when a light value exists. Actual computed ownership evidence is
  in `e2e/ftb-085-border-side-controls.spec.ts`; MCP discovery/read evidence is
  in `e2e/ftb-085-border-mcp.spec.ts`. Tailwind export parity remains pending
  fresh-fixture evidence and is not claimed complete.
- **FTB-013 infolists:** `InfolistsShowcase` provides `CustomerProfileInfolist`,
  `OrderDetailsInfolist`, and `ProductDetailsInfolist` as named schemas on the
  existing showcase page (not separate CRUD pages). Native entry
  samples include ColorEntry, KeyValueEntry, TextEntry, ImageEntry, IconEntry,
  RepeatableEntry (list and native table modes), text badges, rich prose, and
  TextEntry's native bulleted list variant; Fieldset, Tabs, and Flex provide
  distinct layouts. Light/dark contrast, narrow viewport behavior, and live
  foundation changes on actual infolist entries are covered by Compose
  Playwright. Registry entries for `.fi-in-color`, `.fi-in-icon`,
  `.fi-in-image`, `.fi-in-key-value`, `.fi-in-repeatable`,
  `.fi-in-table-repeatable`, `.fi-in-text`, `.fi-in-code`, and `.fi-sc-flex`
  provide selector coverage with color controls where declared. Layout classes
  shared with forms are covered by the existing form entries and are not mapped
  a second time. `CodeEntry` exists in Filament 5.9; FTB-192 adds the approved
  `phiki/phiki` runtime and renders a JSON `CodeEntry` fixture in
  `InfolistsShowcase` with `.fi-in-code` coverage and evidence. The verified
  first-party entry/layout surface is complete.
- **FTB-014 actions/notifications:** `ShowcaseActionsPage` provides named
  `OrderActionsFixture` and `ProductActionsFixture` sections backed by native
  primary, danger, success, warning, info, gray, outline, icon-only, disabled,
  loading, grouped, tooltip, and confirmation actions. `DeleteProductConfirmationModal`
  is a small destructive confirmation with icon, header, description, and footer;
  `OrderStatusModal` is a large form modal with a second footer action and native
  Livewire loading evidence. `NotificationsShowcase` provides
  `OrderStatusNotification` (persistent success), `InventoryWarningNotification`
  (warning with deterministic duration), and `ActionFailureNotification` (danger
  with a dismiss action). The builder registry covers `.fi-btn`, `.fi-ac`,
  `.fi-modal-window`, `.fi-modal-heading`, `.fi-modal-content`, `.fi-modal-footer`,
  `.fi-no`, and `.fi-no-notification` with component/variant/state metadata.
  Query tokens `force_modal` and `force_notification` use native presentation
  paths only; they do not persist, mutate demo data, or replace FTB-016
  `ShowcaseStateControls`. Evidence is in `ActionsShowcaseTest`,
  `e2e/demo-showcase.spec.ts`, `e2e/theme-registry-selectors.spec.ts`, and
  `builder/src/__tests__/theme-registry.spec.ts`.
- **FTB-015 integration:** `ShowcaseIndexPage` integrates Phase 1 widgets and
  navigation, adding `ShowcaseSidebarNavigation`, `GlobalSearchSurface`,
  `ProfileMenuSurface`, `LoginSurface`, and `TenantSwitcherSurface` without
  duplicating dashboard/navigation fixtures. The panel uses the existing native
  sidebar, topbar search, profile menu, and login surface; the tenant fixture is
  explicitly non-persistent and does not enable Filament tenancy.
- **FTB-016 states:** `ShowcaseStateControls` controls `FormValidationState`,
  `FormFocusState`, `TableEmptyState`, `TableLoadingState`,
  `TableSelectedRowState`, `ActionLoadingState`, `ModalOpenState`, and
  `NotificationVisibleState`, plus representative hover/disabled states.
- **FTB-017/018 panel settings:** `IconPackConfiguration`,
  `SemanticResourceIconOverrides`, and `PanelBrandingSettings` separate icon
  configuration from runtime branding/export classification.

Commerce mutation fixtures, if provided in action/table samples, retain the
existing panel authorization and server validation. Destructive or status-change
operations require confirmation; they use the existing resource/domain service
and model path. Read/view operations and dashboard/showcase reads are read-only.
Forced states and presentation controls are not domain mutations and expose no
MCP mutation tool.

## Builder navigation accessibility evidence

FTB-050 editor navigation accessibility is verified separately from demo-panel
coverage by `e2e/ftb-050-editor-layout.spec.ts` (10 Playwright tests). In both
Sidebar and Top modes, deterministic DOM checks assert unique IDs, resolved
ARIA ID references, one tablist, valid tab/tabpanel relationships, and a single
selected/visible panel. Keyboard checks cover mode-appropriate arrow navigation
and visible `:focus-visible` treatment. The 640px/200% zoom test checks document
`scrollWidth <= clientWidth` without hiding overflow and verifies visible,
focusable, in-viewport access to the header export/Inspector actions, Undo/Redo,
both navigation-mode controls, and all navigation tabs. The latest full Compose
run passed 94 of 97 tests; three existing opt-in tests were skipped.
