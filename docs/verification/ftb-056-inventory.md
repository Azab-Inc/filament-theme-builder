# FTB-056 text-color inventory checkpoint

Date: 2026-12-13

This inventory is grounded in the builder registry, the preview bridge mappings, the
demo's registered showcase pages, and the actual Compose iframe rendering. It does
not promote a target merely because a class name appears in a catalog: a target is
`verified` only when its selector is present in a deterministic demo route and the
computed foreground color changes without changing an unrelated property.

The authoritative coverage ledger is maintained in
`builder/src/registry/theme-text-inventory.ts`; this document records selector and
runtime evidence rather than duplicating its counts. The not-applicable target is
excluded from completeness coverage because the demo has no configured tenancy.

## Checkpoint gate evidence

The completeness gate was run from `builder/` with:

```sh
npm run test:unit -- --run src/__tests__/theme-text-completeness.acceptance.spec.ts
```

It **passed** after classifying the unrenderable tenant target as not applicable.

The remaining registry text target is fully promoted:

```text
infolist.layout.flex
```

The guard also includes the eight source-audited nonregistry text descendants listed
in the audit section below. `form.control.text` and `form.layout.text` are now
application-wide verified by the portable selector/export/browser/MCP evidence below.
The live completeness gate now has 0 open text-coverage IDs. Four product-specific targets are marked
`component-verified`; `global.primary` is classified as a non-text
global palette target. `action.group` is excluded as a non-text container after source and
expanded-markup inspection.

## Source-audit classification of remaining open IDs

| Classification | IDs | Current disposition | Evidence / next gate |
| --- | --- | --- | --- |
| Component-verified native targets | `form.product-name`, `form.product-name-label`, `form.product-reference`, `form.contact-phone-placeholder` | Component-verified | These selectors intentionally target one product fixture component and are excluded from application-wide completeness. |
| Native controls/layouts | `form.control.builder`, `form.layout.tabs` | Application-wide verified | Builder now has native consumers in product and customer forms. Tabs uses the common `.fi-tabs-item-label` leaf across the registered form/infolist consumers. |
| Semantic/global surfaces | `infolist.layout.flex` | Application-wide verified | Bounded raw-child selector, mode isolation, export, and browser runtime evidence are recorded below. |
| Native tenant surface | `navigation.tenant-switcher` | Not applicable | The demo has no configured panel tenancy, tenant model/current tenant, or switchable tenant URLs, so the native tenant menu emits no text. It remains catalogued but is excluded from the open count. |
| Verified native text target | `table.header-cell` | Application-wide verified | Installed table template renders visible column labels inside `.fi-ta-header-cell`; browser and MCP evidence below cover selector projection, mode, and isolation from `.fi-ta-header`. |
| Proven non-text/container targets | `form.layout.image`, `modal.window`, `navigation.sidebar`, `navigation.topbar`, `notification.container`, `table.container` | Move to `nonTextTargetIds`; do not add text controls | Installed templates expose only image/alt or child-target content; no independent visible text is emitted by the target container itself. Exact source evidence is recorded below. |
| Native navigation text targets | `navigation.sidebar.group-label`, `navigation.topbar.navigation-text` | Application-wide verified | Registered against the installed native leaves `.fi-sidebar-group-label` and `.fi-topbar-item-label`; these are distinct from their non-text shell entries. |
| Nonregistry non-text descendants | `navigation.profile-menu.trigger-text`, `navigation.login.content` | Classified non-text/non-visible | Runtime profile-menu trigger is avatar-only in this app; the login simple-page content wrapper only contains already-covered heading, field, control, validation, and action descendants. |

`action.group` source evidence: `demo/vendor/filament/actions/src/ActionGroup.php` defines the group as a wrapper around child actions and exposes trigger views (lines 38-78, 202-209); `demo/vendor/filament/support/resources/views/components/button/group.blade.php` renders only a `<div class="fi-btn-group">` around its slot. Runtime inspection of `/demo/admin/actions-showcase` confirmed the collapsed `.fi-ac` surface contains descendant `.fi-btn` actions, while the expanded `Action group` menu exposes `Grouped primary` and `Grouped read-only` as `.fi-dropdown-list-item` text surfaces. Those are covered by the separate `action.button` selectors `.fi-btn` and `.fi-dropdown-list-item`.

## Batch source-audit evidence

| Target | Installed source evidence | Runtime/source classification |
| --- | --- | --- |
| `modal.window` | `demo/vendor/filament/support/resources/views/components/modal/index.blade.php:194-228` creates the `.fi-modal-window` wrapper; `:230-289` renders heading/header children, `:292-301` renders `.fi-modal-content`, and `:303-327` renders `.fi-modal-footer`. | **Non-text/container.** The window emits no independent label; visible strings come from heading, description, content, footer, close-button label, or action children already represented by child targets. |
| `modal.footer` | `.../components/modal/index.blade.php:303-327` creates `.fi-modal-footer`; `:313-324` renders either the supplied footer slot or footer actions. Runtime actions showcase now renders two native footer slots. | **Application-wide verified text.** Bounded selector `.fi-modal-footer > :not(.fi-modal-footer-actions)` isolates direct footer-slot text from action buttons. |
| `notification.container` | `demo/vendor/filament/notifications/resources/views/notifications.blade.php:6-19` creates `.fi-no` and loops `{{ $notification }}` at `:16-18`; notification text is emitted by the child notification view. | **Non-text/container.** `.fi-no` owns status/positioning only; visible text belongs to child `.fi-no-notification` / `.fi-no-notification-text` targets. |
| `table.container` | `demo/vendor/filament/tables/resources/views/index.blade.php:283-289` creates the table main/header container; `:1300-1353` renders record content and `:1780-1883` renders header cells beneath it. | **Non-text/container.** `.fi-ta` contains header, cells, images, and actions but emits no independent text. |
| `table.header-cell` | `.../tables/resources/views/index.blade.php:1798-1883` creates each `<th class="fi-ta-header-cell">` and emits `$columnLabel` at `:1844-1848` / `:1874-1881`; runtime `/demo/admin/tables-showcase` exposed visible labels including `Product`, `SKU`, `Status`, and `Orders`. | **Application-wide verified text.** Native selector `.fi-ta-header-cell` is a real text-bearing leaf distinct from `.fi-ta-header`; browser and MCP tests verify recoloring and header-container isolation. |
| `table.cell.image` | `demo/vendor/filament/tables/src/Columns/ImageColumn.php:430-477` renders the `.fi-ta-image` wrapper; `:510-530` emits `<img alt=...>`; `:546-554` emits `.fi-ta-image-limited-remaining-text`. Runtime product and inventory tables now render limited-count text. | **Application-wide verified text.** Bounded selector `.fi-ta-image-limited-remaining-text` targets visible overflow text only and never the image or `alt`. |
| `navigation.sidebar` | `demo/vendor/filament/filament/resources/views/livewire/sidebar.blade.php:25-206` creates the sidebar shell; child item labels are emitted by `components/sidebar/item.blade.php:90-100`, and group labels by `components/sidebar/group.blade.php:50-56`. | **Non-text/container.** `.fi-sidebar` emits no independent text; visible labels and badges are child targets (`navigation.sidebar-label`, `navigation.sidebar-badge`, and separately tracked group labels). |
| `navigation.topbar` | `demo/vendor/filament/filament/resources/views/livewire/topbar.blade.php:22-29` creates `.fi-topbar`; navigation groups/items are rendered at `:141-162` and the topbar item label is emitted by `components/topbar/item.blade.php:37-45`. | **Non-text/container.** The shell has no independent text; labels are child `.fi-topbar-item-label` / separately tracked navigation text. |
| `infolist.layout.flex` | `demo/vendor/filament/schemas/src/Components/Flex.php:62-75` creates `.fi-sc-flex`; `:74-117` renders each child component, and `:28-29` permits string/Htmlable schema children. Compose `/demo/admin/infolists-showcase` renders `.fi-sc-flex` containing `.fi-in-text` entries and raw `<span>` children. | **Application-wide verified.** `.fi-sc-flex > .fi-growable:not(:has(.fi-in-text)) > span` isolates raw string/Htmlable leaves without recoloring nested `.fi-in-text` entries; browser mode/isolation, export, and MCP evidence cover the promotion. |
| `form.layout.image` | `demo/vendor/filament/schemas/src/Components/Image.php:122-141` creates `.fi-sc-image`; `:145-151` emits only an `<img>` with `alt` and `src` (optional tooltip metadata). | **Non-text/container.** No visible text node is emitted by the installed Image component; `alt` is accessibility text, not visible text. |
| `form.control.color-picker` | `demo/vendor/filament/forms/src/Components/ColorPicker.php:155-160` emits the native `.fi-input`; `:162-170` emits the aria-hidden preview swatch; `:172-184` emits the hidden picker panel. | **Application-wide verified text.** `.fi-fo-color-picker .fi-input` isolates the editable visible text value from the preview swatch and picker panel. |
| `form.layout.unordered-list` | `demo/vendor/filament/schemas/src/Components/UnorderedList.php:67-85` creates `<ul class="fi-sc-unordered-list">` and wraps each child component in `<li>`. | **Application-wide verified text.** `.fi-sc-unordered-list > li > .fi-sc-text` isolates direct native Text children without claiming nested controls or list markers. |
| `form.layout.wizard` | `demo/vendor/filament/schemas/src/Components/Wizard.php:419-506` emits step buttons; `:482-488` emits `.fi-sc-wizard-header-step-label` and optional `.fi-sc-wizard-header-step-description`, while icons/separators are separate descendants. | **Application-wide verified text.** Label/description selectors exclude wizard buttons, icons, separators, and footer actions. |
| `form.section` | `demo/vendor/filament/support/resources/views/components/section/index.blade.php:84-97` emits `.fi-section-header-heading` and `.fi-section-header-description`; the collapse icon button is emitted separately at `:106-119`. | **Application-wide verified text.** Heading/description selectors isolate visible section copy from nested form inputs and collapse icons. |
| `infolist.entry.color` | `demo/vendor/filament/infolists/src/Components/ColorEntry.php:73-135` emits only `.fi-in-color-item` swatches; the color is exposed through CSS background and optional `aria-label`, with no visible text node. | **Non-text.** The entry has no independent visible text; do not add a color control. |
| `infolist.entry.key-value` | `demo/vendor/filament/infolists/src/Components/KeyValueEntry.php:73-107` emits native table headings and key/value cells under `.fi-in-key-value`. | **Application-wide verified text.** `.fi-in-key-value th` and `.fi-in-key-value td` isolate labels and values without claiming a container, input, or icon. |
| `infolist.entry.repeatable` | `demo/vendor/filament/infolists/src/Components/RepeatableEntry.php:239-247` wraps child entries in `.fi-in-repeatable-item`; `:287-347` renders table repeatables under `.fi-in-table-repeatable`. | **Application-wide verified text.** Native child `.fi-in-text` leaves are targeted in both list and table repeatable variants. |
| `navigation.login` | `demo/vendor/filament/filament/resources/views/components/page/simple.blade.php:16-29` creates the simple-page shell; `components/header/simple.blade.php:7-22` emits `.fi-simple-header-heading` and `.fi-simple-header-subheading`. | **Application-wide verified header text.** Header selectors exclude the login form inputs and validation descendants; login content remains a separately tracked nonregistry surface. |
| `navigation.profile-menu` | `demo/vendor/filament/filament/resources/views/components/user-menu.blade.php:45-86` renders the trigger branch and `:106-157` renders open menu actions; dropdown labels are emitted by `support/resources/views/components/dropdown/list/item.blade.php:135-136`. | **Application-wide verified open-menu text.** `.fi-user-menu .fi-dropdown-list-item-label` excludes avatar/icon descendants. The installed topbar branch renders avatar-only trigger markup in this demo, so `.fi-user-menu-trigger-text` remains separately tracked as runtime-unverified. |
| `navigation.tenant-switcher` | `demo/vendor/filament/filament/resources/views/components/tenant-menu.blade.php:15-23` requires `filament()->getTenant()` and `getSwitchableTenants()`; `:71-86` emits the trigger text and `:122-145` emits switchable tenant items. The demo has no panel tenancy configuration, tenant model/current tenant, or switchable tenant URLs. | **Not applicable.** No native tenant menu renders text in this configured demo; the target remains catalogued for future tenancy-enabled coverage but is excluded from completeness. |

## Promoted text-color targets

**Correction for FTB-193:** the six `support.*` mappings below are implementation notes, not application-wide verification. Only the tooltip background and arrow and a light badge sample were directly exercised by the paired fixture. Use the [current coverage checkpoint](../../builder/src/registry/coverage-checkpoint.json) for dispositions.

| Target | Verified selector | Runtime fixture | Scope implemented | Evidence |
| --- | --- | --- | --- | --- |
| `form.product-name` | `.fi-fo-text-input .fi-input` | `/demo/admin/forms-showcase` | Global, component, variant, focus state | Existing product-name browser/unit coverage; focused state slot assertion in `ftb-056-text-color-*.spec.ts` |
| `form.product-name-label` | `.fi-fo-field-label[for="form.product_name"]` | `/demo/admin/forms-showcase` | Global only | `ftb-056-text-color-*.spec.ts`, label/input isolation assertion |
| `form.product-reference` | `.fi-ftb-product-reference` | `/demo/admin/forms-showcase` | Global only | `ftb-056-text-color-*.spec.ts`, product-name isolation assertion |
| `form.contact-phone-placeholder` | `.fi-ftb-contact-phone::placeholder` | `/demo/admin/forms-showcase` | Global only; placeholder pseudo-element | `ftb-056-text-color-*.spec.ts`, computed placeholder color assertion |
| `form.control.select` | `.fi-ftb-order-status-select` | `/demo/admin/forms-showcase` | Global only; real Select input | `ftb-056-text-color-*.spec.ts`, computed Select color assertion |
| `form.control.date` | `.fi-ftb-product-launch-date` | `/demo/admin/forms-showcase` | Global only; real DatePicker input | `ftb-056-text-color-*.spec.ts`, computed DatePicker color assertion |
| `form.control.file-upload` | `.fi-ftb-product-image-upload` | `/demo/admin/forms-showcase` | Global only; rendered upload label/helper surface | `ftb-056-text-color-*.spec.ts`, computed upload-surface color assertion |
| `form.control.key-value` | `.fi-ftb-product-attributes` | `/demo/admin/forms-showcase` | Global only; nested key/value text surface | `ftb-056-text-color-*.spec.ts`, nested value-preservation assertion |
| `form.control.text` | `.fi-fo-text-input .fi-input` | `/demo/admin/forms-showcase` | Global only; Filament-native TextInput selector across consumer fields; the product-name target uses an ID-specific selector with higher specificity | `ftb-056-text-color-*.spec.ts`, multiple native input and product-name isolation assertions |
| `form.control.textarea` | `.fi-fo-textarea` | `/demo/admin/forms-showcase` | Application-wide verified; native Filament Textarea wrapper, global light/dark values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, mode isolation, unaffected select text/icon isolation; preview/export and MCP discovery/read coverage |
| `form.control.toggle-buttons` | `.fi-fo-toggle-buttons` | `/demo/admin/forms-showcase` | Application-wide verified; native Filament ToggleButtons wrapper, global light/dark values | `ftb-056-text-color-*.spec.ts`, clean rendered-label consumer evidence, mode isolation, background/icon isolation, unaffected select text; preview/export and MCP discovery/read coverage |
| `form.control.toggle` | `.fi-toggle` | `/demo/admin/forms-showcase` | Application-wide verified; native Filament Toggle leaf, global light/dark values | `ftb-056-text-color-*.spec.ts`, native selector without fixture-based lookup, mode isolation, background/icon isolation, unaffected select text; preview/export and MCP discovery/read coverage |
| `form.validation.error` | `.fi-fo-field-wrp-error-message` | `/demo/admin/forms-showcase`, real required-error flow | Application-wide verified; native Filament validation message, explicit light/dark values | `ftb-056-text-color-*.spec.ts`, clean native selector evidence, explicit mode overrides, background/icon and placeholder isolation; preview/export and MCP discovery/read coverage |
| `form.control.radio` | `.fi-fo-radio` | `/demo/admin/forms-showcase` | Application-wide verified; native Filament Radio group, global light/dark values | `ftb-056-text-color-*.spec.ts`, clean rendered-label consumer evidence, mode isolation, background/icon isolation; preview/export and MCP discovery/read coverage |
| `form.field` | `.fi-fo-field` | `/demo/admin/forms-showcase` | Application-wide verified; native Filament field wrapper, global light/dark values | `ftb-056-text-color-*.spec.ts`, native selector lookup, mode-local nested input/helper baselines, background/icon isolation; preview/export and MCP discovery/read coverage |
| `form.layout.actions` | `.fi-sc-actions` | `/demo/admin/forms-showcase` | Application-wide verified; native Filament actions layout, global light/dark values | `ftb-056-text-color-*.spec.ts`, clean native action-button consumer, mode-local action-button background baseline, background/icon isolation; preview/export and MCP discovery/read coverage |
| `form.layout.callout` | `.fi-callout` | `/demo/admin/forms-showcase` | Application-wide verified; native Filament Callout layout, global light/dark values | `ftb-056-text-color-*.spec.ts`, native callout consumer, nested action preservation, mode isolation, background/icon isolation; preview/export and MCP discovery/read coverage |
| `form.layout.empty-state` | `.fi-empty-state` | `/demo/admin/forms-showcase` | Application-wide verified; native Filament EmptyState layout, global light/dark values | `ftb-056-text-color-*.spec.ts`, native empty-state consumer, nested semantics preservation, preview/export and MCP discovery/read coverage |
| `form.layout.fieldset` | `.fi-fieldset` | `/demo/admin/forms-showcase` | Application-wide verified; native Filament Fieldset layout, global light/dark values | `ftb-056-text-color-*.spec.ts`, clean native fieldset consumer, nested input/background/icon isolation, preview/export and MCP discovery/read coverage |
| `form.layout.form` | `.fi-sc.fi-grid` | `/demo/admin/forms-showcase` | Application-wide verified; native Filament schema form root, global light/dark values | `ftb-056-text-color-*.spec.ts`, clean native schema-form consumer, nested input/background/icon isolation, preview/export and MCP discovery/read coverage |
| `form.layout.fused-group` | `.fi-sc-fused-group` | `/demo/admin/forms-showcase` | Application-wide verified; native Filament FusedGroup layout, global light/dark values | `ftb-056-text-color-*.spec.ts`, clean native fused-group consumer, nested input/background/icon isolation, preview/export and MCP discovery/read coverage |
| `form.layout.grid` | `div > .fi-grid.fi-sc` | `/demo/admin/forms-showcase` | Application-wide verified; bounded native Filament Grid layout selector excludes the schema-form root, global light/dark values | `ftb-056-text-color-*.spec.ts`, clean native grid consumer, schema-form/input/background/icon isolation, parser/security tests, preview/export and MCP discovery/read coverage |
| `form.field.help` | `.fi-fo-field-content-col .fi-sc-text` | `/demo/admin/forms-showcase` | Application-wide verified; native Filament field-help schema text, global light/dark values | `ftb-056-text-color-*.spec.ts`, clean helper consumer, input/background/icon isolation, preview/export and MCP discovery/read coverage |
| `navigation.sidebar-badge` | `.fi-sidebar-item-badge-ctn .fi-badge` | `/demo/admin/showcase` | Application-wide verified; visible foreground, mode isolation, reset | [Badge follow-up](./ftb-041.md#visible-number-follow-up); existing MCP identity unchanged |
| `dashboard.table` | `.fi-wi-table .fi-ta-text` | `/demo/admin` | Application-wide verified; native dashboard TableWidget text cells, global light/dark values | `ftb-056-text-color-*.spec.ts`, clean dashboard widget consumer, widget background/icon isolation, preview/export and MCP discovery/read coverage |
| `form.control.builder` | `.fi-fo-builder` discovery; `.fi-fo-builder .fi-fo-builder-item-header-label, .fi-fo-builder .fi-fo-field-label-content` text projection | `/demo/admin/forms-showcase` | Application-wide verified; native Builder block header/field-label text across product and customer forms, global light/dark values | `ftb-056-text-color-*.spec.ts`, two Builder block consumers, nested input/background/icon isolation; registry/export coverage |
| `form.control.checkbox-list` | `.fi-fo-checkbox-list` discovery; `.fi-fo-checkbox-list-option-label, .fi-fo-checkbox-list-option-description` text projection | `/demo/admin/forms-showcase` | Application-wide verified; two clean native CheckboxList consumers with global light/dark values | `ftb-056-text-color-*.spec.ts`, two native option consumers, checkbox/background/icon isolation; registry/export/MCP discovery-read-set coverage |
| `form.control.color-picker` | `.fi-fo-color-picker .fi-input` | `/demo/admin/forms-showcase` | Application-wide verified; native color value input only | Native ColorPicker consumers, light/dark values, preview-swatch isolation; registry/export/browser/MCP coverage |
| `form.layout.unordered-list` | `.fi-sc-unordered-list > li > .fi-sc-text` | `/demo/admin/forms-showcase` | Application-wide verified; direct native Text children only | Two native list consumers, light/dark values, nested-content isolation; registry/export/browser/MCP coverage |
| `form.layout.wizard` | `.fi-sc-wizard-header-step-label, .fi-sc-wizard-header-step-description` | `/demo/admin/forms-showcase` | Application-wide verified; step labels/descriptions only | Native Wizard labels/descriptions, light/dark values, icon/button isolation; registry/export/browser/MCP coverage |
| `form.section` | `.fi-section-header-heading, .fi-section-header-description` | `/demo/admin/forms-showcase` | Application-wide verified; heading/description only | Native Section headings/descriptions, light/dark values, nested-input/collapse-icon isolation; registry/export/browser/MCP coverage |
| `form.control.code-editor` | `.fi-fo-code-editor` discovery; `.fi-fo-code-editor .cm-content` text projection | `/demo/admin/forms-showcase` | Application-wide verified; native CodeEditor content across customer-contact and product-editor consumers, global light/dark values | `ftb-056-text-color-*.spec.ts`, two CodeMirror content/chrome/background isolation consumers; registry/export/MCP discovery-read-set coverage |
| `form.control.checkbox` | `.fi-checkbox-input` discovery; `.fi-checkbox-input + .fi-fo-field-label-content` text projection | `/demo/admin/forms-showcase` | Application-wide verified; native Checkbox labels across product-editor and customer-contact consumers, global light/dark values | `ftb-056-text-color-*.spec.ts`, surrounding-label markup audit, checkbox input isolation; registry/export/MCP discovery-read-set coverage |
| `form.control.markdown-editor` | `.fi-fo-markdown-editor` discovery; `.fi-fo-markdown-editor .CodeMirror-code` text projection | `/demo/admin/forms-showcase` | Application-wide verified; native MarkdownEditor text across customer-contact and product-editor consumers, global light/dark values | `ftb-056-text-color-*.spec.ts`, two CodeMirror content/chrome/background isolation consumers; registry/export/MCP discovery-read-set coverage |
| `form.control.rich-editor` | `.fi-fo-rich-editor` discovery; `.fi-fo-rich-editor-content` text projection | `/demo/admin/forms-showcase` | Application-wide verified; native RichEditor text across customer-contact and product-editor consumers, global light/dark values | `ftb-056-text-color-*.spec.ts`, two TipTap content/toolbar/background isolation consumers; registry/export/MCP discovery-read-set coverage |
| `form.control.one-time-code` | `.fi-one-time-code-input-ctn` discovery; `.fi-one-time-code-input-digit` text projection | `/demo/admin/forms-showcase` | Application-wide verified; native OneTimeCode digits across customer-contact and product-editor consumers, global light/dark values | `ftb-056-text-color-*.spec.ts`, two native digit consumers, neighboring-input/background isolation; registry/export/MCP discovery-read-set coverage |
| `form.control.slider` | `.fi-fo-slider` discovery; `.fi-fo-slider .noUi-value, .fi-fo-slider .noUi-tooltip` text projection | `/demo/admin/forms-showcase` | Application-wide verified; native Slider pip/tooltip text across product-editor and customer-contact consumers, distinct labels, global light/dark values | `ftb-056-text-color-*.spec.ts`, two native consumers with pip/tooltip versus track and neighboring-text isolation; registry/export/MCP discovery-read-set coverage |
| `form.layout.repeater` | `.fi-fo-repeater` discovery; `.fi-fo-repeater-item-header-label` text projection | `/demo/admin/forms-showcase` | Application-wide verified; native Repeater item labels across customer-contact and product-editor consumers, distinct label modes, global light/dark values | `ftb-056-text-color-*.spec.ts`, two native consumers with nested-input/item-surface/icon isolation; registry/export/MCP discovery-read-set coverage |
| `form.layout.tabs` | `.fi-tabs-item-label` | `/demo/admin/forms-showcase` and `/demo/admin/infolists-showcase` | Application-wide verified; common native tab-label leaf across form and infolist consumers | `ftb-056-text-color-*.spec.ts`, two form-tab consumers plus non-form Infolist isolation, selection/surface/input/icon checks; registry/export/MCP discovery/read coverage |
| `form.layout.text` | `.fi-sc-text:not(.fi-fo-field-content-col .fi-sc-text)` discovery and text projection | `/demo/admin/forms-showcase` | Application-wide verified; native standalone schema Text only, explicitly excluding field-help descendants | Failing-first Playwright proved broad `.fi-sc-text` recolored helper text; corrected Playwright passed with non-overlapping scopes; registry validation, preview/export and MCP discovery/read coverage |
| `form.control.tags-input` | `.fi-fo-tags-input` discovery; `.fi-fo-tags-input .fi-badge-label` text projection | `/demo/admin/forms-showcase` | Application-wide verified; native TagsInput badge text across product-editor and customer-contact consumers, distinct labels, global light/dark values | `ftb-056-text-color-*.spec.ts`, two native consumers with badge versus input-surface and neighboring-text isolation; registry/export/MCP discovery-read-set coverage |
| `button.primary` | `.fi-btn.fi-color-primary` | `/demo/admin/actions-showcase` | Application-wide verified; primary variant/global light/dark and hover state | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, variant/state/mode isolation, background/icon isolation; MCP discovery/read coverage |
| `button.secondary` | `.fi-btn.fi-outlined` | `/demo/admin/actions-showcase` | Application-wide verified; secondary variant/global light/dark and hover state | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, variant/state/mode isolation, background/icon isolation; MCP discovery/read coverage |
| `action.button` | `.fi-btn` | `/demo/admin/actions-showcase` | Application-wide verified; global light/dark values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, mode isolation, per-mode background/icon isolation; MCP discovery/read coverage |
| `table.header` | `.fi-ta-header` | `/demo/admin/tables-showcase` | Application-wide verified; global light/dark values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, mode isolation, table-cell/background isolation; MCP discovery/read coverage |
| `table.header-cell` | `.fi-ta-header-cell` | `/demo/admin/tables-showcase` | Application-wide verified; native visible column-label cells, global light/dark values | Failing-first then passing `ftb-056-text-color-*.spec.ts` test; header-container isolation; MCP discovery/read coverage; preview/export mapping |
| `table.cell.text` | `.fi-ta-text` | `/demo/admin/tables-showcase` | Application-wide verified; global light/dark values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, mode isolation, table-header/background isolation; MCP discovery/read coverage |
| `table.cell.image` | `.fi-ta-image-limited-remaining-text` | `/demo/admin/tables-showcase`, product and inventory tables | Application-wide verified; visible limited-count text only, not image/alt, global light/dark values | Failing-first then passing browser coverage; two native image-column consumers, image/alt/icon isolation; preview/export and MCP discovery/read coverage |
| `navigation.sidebar-label` | `.fi-sidebar-item-label` | `/demo/admin/showcase`, desktop preview width | Application-wide verified; global light/dark values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, light/dark mode isolation, icon color isolation; MCP discovery/read coverage |
| `navigation.global-search` | `.fi-global-search-field .fi-input` | `/demo/admin`, real global search input | Application-wide verified; global light/dark values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, mode isolation, background/icon isolation, and reset assertions; MCP discovery/read coverage |
| `modal.content` | `.fi-modal-content` | `/demo/admin/actions-showcase`, open Order status modal | Application-wide verified; open-state light/dark values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, modal-state/mode isolation, heading/icon isolation; MCP discovery/read coverage |
| `modal.heading` | `.fi-modal-heading` | `/demo/admin/actions-showcase`, open Order status modal | Application-wide verified; open-state light/dark values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, modal-state/mode isolation, content/icon isolation; MCP discovery/read coverage |
| `modal.footer` | `.fi-modal-footer > :not(.fi-modal-footer-actions)` | `/demo/admin/actions-showcase`, two opened footer-slot modals | Application-wide verified; footer-slot text only, separate from action buttons, global light/dark values | Failing-first then passing browser coverage; two native footer-slot consumers, action-button/background isolation; preview/export and MCP discovery/read coverage |
| `notification.item` | `.fi-no-notification .fi-no-notification-text` | `/demo/admin/notifications-showcase`, success notification | Application-wide verified; notification-state light/dark values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, mode isolation, notification container/icon isolation; MCP discovery/read coverage |
| `notification.success.item` | `.fi-no-notification.fi-status-success .fi-no-notification-text` | `/demo/admin/notifications-showcase`, success notification | Application-wide verified; success-state light/dark values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, success-state/mode isolation, notification container/icon isolation; MCP discovery/read coverage |
| `dashboard.stats` | `.fi-wi-stats-overview-stat-value` | `/demo/admin`, commerce overview widget | Application-wide verified; global light/dark values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, mode isolation, stat-label/background isolation; installed stats card renders no SVG icon; MCP discovery/read coverage |
| `dashboard.chart` | `.fi-wi-chart` | `/demo/admin`, Filament Chart.js widget | Application-wide verified; global light/dark renderer-backed values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, Chart.js `options.color`, mode isolation, background/icon isolation, and dataset preservation assertions; MCP discovery/read coverage |
| `infolist.entry.text` | `.fi-in-text` | `/demo/admin/infolists-showcase`, product/customer/order entries | Application-wide verified; global light/dark values | `ftb-056-text-color-*.spec.ts`, clean consumer/no fixture class assertion, multiple-entry mode isolation, background/icon isolation; MCP discovery/read coverage |
| `infolist.entry.key-value` | `.fi-in-key-value th`, `.fi-in-key-value td` | `/demo/admin/infolists-showcase`, customer/product key-value entries | Application-wide verified; global light/dark values | Native table header/value isolation; browser, export, and MCP discovery/read coverage |
| `infolist.entry.repeatable` | `.fi-in-repeatable .fi-in-text`, `.fi-in-table-repeatable .fi-in-text` | `/demo/admin/infolists-showcase`, list and table repeatables | Application-wide verified; global light/dark values | Native child text isolation across both repeatable renderers; browser, export, and MCP discovery/read coverage |
| `navigation.login` | `.fi-simple-header-heading`, `.fi-simple-header-subheading` | `/demo/admin/login` | Application-wide verified header text; login content remains separate | Native login header light/dark values and input isolation; browser, export, and MCP discovery/read coverage |
| `navigation.profile-menu` | `.fi-user-menu-trigger-text`, `.fi-user-menu .fi-dropdown-list-item-label` | `/demo/admin/showcase`, open profile menu | Application-wide verified open-menu labels; topbar trigger is avatar-only in this demo | Open menu label light/dark values and avatar/icon isolation; browser, export, and MCP discovery/read coverage |
| `support.badge` | `.fi-badge` | `/demo/admin/actions-showcase`, `/demo/admin/showcase` | Application-wide verified; native badge text with global light/dark values | Native fixture assertions, refreshed light/dark snapshots, export/projection parity, and paired MCP/browser support test |
| `support.breadcrumbs` | `.fi-breadcrumbs` | `/demo/admin/actions-showcase`, resource pages | Application-wide verified; native breadcrumb container text | Explicit support fixture, route audit coverage, refreshed snapshots, export/projection and MCP/browser parity |
| `support.input` | `.fi-input` | `/demo/admin/forms-showcase` | Application-wide verified; native input value text across shared form controls | FormsShowcase fixture assertions, focused states, refreshed snapshots, export/MCP parity |
| `support.link` | `.fi-link` | `/demo/admin/actions-showcase` | Application-wide verified; native link text | Explicit support fixture, refreshed snapshots, export/projection and MCP parity |
| `support.pagination` | `.fi-pagination` | `/demo/admin/actions-showcase`, `/demo/admin/tables-showcase` | Application-wide verified; native pagination controls text | Explicit paginator/support fixture plus table pagination, refreshed snapshots, export/MCP parity |
| `support.tooltip` | `.tippy-box` (plus `.tippy-arrow` registry selector) | `/demo/admin/actions-showcase` | Application-wide verified tippy.js tooltip text/background; installed source has no `.fi-tooltip` | Visible hover fixture in paired MCP/browser test, allowlisted tippy selectors, export/projection parity |

The action, table, and badge mappings are deliberately global. Button primary and
secondary now have separately verified variant and hover-state rows. Table and
badge variant/state dimensions remain unknown/deferred.

## Registry inventory

### Core entries

| Family | Entries | Text-color status |
| --- | --- | --- |
| Button | `button.primary`, `button.secondary` | Foreground controls declared; primary and secondary variant/hover runtime verified |
| Global | `global.primary` | Non-text global palette target; retained for legacy primary-color resolution, excluded from text completeness |
| Form | `form.product-name`, `form.product-name-label`, `form.product-reference`, `form.contact-phone-placeholder` | Component-verified; intentionally scoped to the product/contact fixture components |

### Component showcase entries

| Entries | Selector evidence | Text-color status |
| --- | --- | --- |
| `action.button`, `table.header`, `table.header-cell`, `table.cell.text`, `table.cell.image` | `.fi-btn`, `.fi-ta-header`, `.fi-ta-header-cell`, `.fi-ta-text`, `.fi-ta-image-limited-remaining-text` | Verified/promoted global controls; image selector is limited-count text only |
| `table.container` | `.fi-ta` | Proven non-text container |
| `action.group` | `.fi-ac` | Selector cataloged; text semantics unknown |
| `modal.content`, `modal.footer`, `modal.heading`, `modal.window` | `.fi-modal-content`, `.fi-modal-footer > :not(.fi-modal-footer-actions)`, `.fi-modal-heading`, `.fi-modal-window` | `modal.content`, `modal.footer`, and `modal.heading` promoted globally; window is proven non-text |
| `notification.container`, `notification.item`, `notification.success.item` | `.fi-no`, `.fi-no-notification .fi-no-notification-text`, `.fi-no-notification.fi-status-success .fi-no-notification-text` | Generic item and success item promoted; container/non-success variants remain inventory-only |
| `dashboard.table` | `.fi-wi-table` | Runtime route exists; table-widget descendant projection unknown |

### Support showcase entries

| Entries | Selector evidence | Text-color status |
| --- | --- | --- |
| `support.badge`, `support.breadcrumbs`, `support.input`, `support.link`, `support.pagination`, `support.tooltip` | `.fi-badge`, `.fi-breadcrumbs`, `.fi-input`, `.fi-link`, `.fi-pagination`, `.tippy-box`/`.tippy-arrow` | Promoted text surfaces with verified fixtures and refreshed snapshots; tooltip uses bundled tippy.js because no `.fi-tooltip` is emitted |
| `support.avatar`, `support.dropdown`, `support.icon-button`, `support.icon`, `support.loading-indicator`, `support.loading-section` | `.fi-avatar`, `.fi-dropdown`/`.fi-dropdown-panel`, `.fi-icon-btn`, `.fi-icon`, `.fi-loading-indicator`, `.fi-loading-section` | Proven non-text/icon/container targets; selector and declared metadata evidence recorded in `ftb-193-inventory.md` |

### Navigation showcase entries

| Entries | Selector evidence | Text-color status |
| --- | --- | --- |
| `navigation.global-search` | `.fi-global-search-field .fi-input` | Verified/promoted real input text surface |
| `navigation.login` | `.fi-simple-header-heading`, `.fi-simple-header-subheading` | Header text promoted; login form/content remains separately tracked |
| `navigation.profile-menu` | `.fi-user-menu-trigger-text`, `.fi-user-menu .fi-dropdown-list-item-label` | Open-menu labels promoted; current topbar trigger is avatar-only and trigger text remains nonregistry |
| `navigation.sidebar` | `.fi-sidebar` | Foundation surface exists; navigation label/icon spillover rules require separate evidence |
| `navigation.sidebar-badge` | `.fi-sidebar-item-badge-ctn .fi-badge` | Verified global control; wrapper remains the registry anchor |
| `navigation.sidebar.group-label` | `.fi-sidebar-group-label` | Application-wide verified native group-heading text |
| `navigation.tenant-switcher` | `.fi-tenant-menu-trigger-text`, `.fi-tenant-menu .fi-dropdown-list-item-label` | Not applicable; native selectors cataloged, but no configured tenant consumer exists in this demo |
| `navigation.topbar` | `.fi-topbar` | Cataloged; runtime text descendants are not a safe single target |
| `navigation.topbar.navigation-text` | `.fi-topbar-item-label` | Application-wide verified native navigation text |

### Form and infolist entries

The catalog contains the following selector-backed entries. They are inventory
records only unless explicitly promoted above; `controls: []` means no semantic
text-color control is currently claimed.

`form.control.slider`,
`form.layout.image`,
`form.layout.tabs`, `infolist.entry.color`, `infolist.layout.flex`.

The demo has forms and infolists showcase routes for runtime inspection. The
Select, Textarea, and ToggleButtons controls above now use fixture-owned classes
because their rendered text-bearing surfaces were verified in Compose. Their
remaining unsupported form controls and layout descendants remain inventory-only. Their
descendant text selectors are intentionally not promoted without a stable,
component-specific selector and isolation test. `.fi-in-text` is promoted as
the shared infolist entry-text target; specialized infolist descendants remain
inventory-only except for the promoted KeyValue and Repeatable native text
leaves. The product-name input remains the only form control with
verified component/variant/state text semantics; the disabled product-reference
input and the three shared control fixtures are separate fixture-owned global
targets. Native ColorPicker, UnorderedList, Wizard, and Section text leaves are
now promoted globally using the installed selectors documented above.

The Flex layout remains explicitly open despite runtime evidence: the infolists
showcase renders native raw string/`Htmlable` children and the browser checkpoint
confirms both visible strings, but the installed renderer provides no stable
native leaf selector that can isolate those children from the surrounding Flex
layout. No control, preview mapping, or export rule is claimed for
`infolist.layout.flex`.

`form.layout.callout` is promoted only for the fixture-owned `.fi-ftb-product-callout`
instance on `/demo/admin/forms-showcase`. This is fixture-specific coverage, not an
application-wide claim for every Filament `Callout` component; additional callout
instances still require their own stable selector and isolation evidence.

`form.layout.empty-state` is likewise promoted only for the fixture-owned
`.fi-ftb-product-empty-state` instance. Generic `.fi-empty-state` and
`.fi-sc-empty-state` selectors remain registry lookup contracts, not application-wide
styling claims.

## Nonregistry rendered-text audit

The exhaustive source audit includes text-bearing descendants that do not yet have
their own registry entry. The installed Filament templates show these concrete
surfaces:

| Source surface | Actual text-bearing selectors | Current decision |
| --- | --- | --- |
| Global search | `.fi-global-search-field .fi-input`, `.fi-global-search-result-heading`, `.fi-global-search-result-details`, `.fi-global-search-result-detail-label`, `.fi-global-search-result-detail-value` | All five native leaves are promoted; the Compose browser fixture populates `DEMO-ORDER-1001` with native status/total details and verifies independent light/dark edits |
| Profile menu | `.fi-user-menu-trigger-text` and menu-item text descendants | The installed app renders the topbar avatar-only trigger; browser evidence records zero `.fi-user-menu-trigger-text` nodes. Open-menu item labels remain covered by `navigation.profile-menu`; trigger text is classified non-text/non-visible |
| Login/simple page | `.fi-simple-page-content` and descendant labels/errors | The wrapper is a container; runtime login evidence shows visible heading plus covered form labels/controls/validation/action descendants. Classified non-text rather than adding a broad selector |
| Sidebar/topbar | `.fi-sidebar-group-label`, `.fi-sidebar-item-label`, `.fi-topbar-item-label` | Sidebar group and topbar item leaves are registered; sidebar group is browser-verified, while topbar item markup is source-backed because this demo has no configured topbar navigation item |

The registry entries `infolist.entry.icon` and `infolist.entry.image` are classified
as verified non-text targets: the showcase source uses `IconEntry` for an SVG
indicator and `ImageEntry` for an image with an accessibility-only alt value, not
visible text content in the target element. Containers, image cells, and layout
wrappers are not treated as
unsupported merely because their catalog selectors exist. They remain inventory
records only where the source/runtime audit has not established a rendered text
surface that can be isolated without recoloring unrelated descendants.

## Unknowns and explicit non-claims

### Chart integration path

The dashboard chart is no longer inventory-only: Filament's `ChartWidget`
renders `RevenueOrdersChartWidget::getData()` into the Alpine `chart` component
(`x-load-src="filament/widgets"`) and paints labels, grid, tooltip, and series
text onto a bare `<canvas>` inside `.fi-wi-chart-canvas-ctn`. The concrete code
path is `demo/vendor/filament/widgets/resources/js/components/chart.js`:
`initChart()` constructs `new Chart(...)`, `applyChartColors()` sets
`options.color`, and `updateChartTheme()` refreshes the Chart.js instance. The
preview bridge currently exposes only the hidden `.fi-wi-chart-text-color` and
related color spans, while `preview-bridge.blade.php` maps canvas picks to their
owning chart container. The implemented integration uses that existing
sentinel, calls the existing `updateChartTheme()` method after bridge CSS is
updated, and exports the same sentinel selector for portable Filament
consumers. Promoting `.fi-wi-chart` or the canvas itself would not change the
canvas-rendered labels and remains prohibited.

- Variant-specific table header/cell colors are unknown: the current fixture has
  multiple tables and column types but no stable registry-to-variant context.
- Button palette/disabled/loading text states are cataloged but not claimed by the
  shared `.fi-btn` control; applying one selector to all states would be spillover.
- Sidebar badge color is verified only while the responsive sidebar is rendered at
  desktop width. Collapsed/mobile badge presentation is unknown.
- Badge foreground versus badge icon/label inheritance needs a dedicated fixture
  and isolation assertion; this checkpoint only proves the badge container's
  computed color.
- Modal footer/window, notification container/non-success variants and states,
  dashboard table-widget text, and remaining form-control text mappings
  remain unknown until deterministic runtime selectors and unaffected-property
  assertions are available.

## Criterion map for this checkpoint

| Criterion | Assertion/runtime observation | Result |
| --- | --- | --- |
| Registry controls are explicit | Parameterized registry unit test checks target, selector, and `color` control | Passed |
| Inventory completeness guard | `theme-registry-catalog.spec.ts` requires every registry target to appear exactly once in the explicit promoted/inventory-only ledger | Passed |
| In-scope completeness acceptance gate | `theme-text-completeness.acceptance.spec.ts` rejects any non-empty inventory-only set | Intentionally failing: open targets remain; this is the real FTB-056 completion gate |
| Editor uses shared seam | Parameterized Vue inventory checks action/table/badge field IDs | Passed |
| Form compatibility preserved | Existing product-name unit and browser journeys | Passed |
| Table header projection | Compose browser computes `rgb(190, 18, 60)` on `.fi-ta-header` | Passed |
| Table text projection | Compose browser computes `rgb(37, 99, 235)` on `.fi-ta-text` | Passed |
| Sidebar badge projection | Compose desktop browser computes `rgb(22, 163, 74)` on `.fi-sidebar-item-badge-ctn .fi-badge` | Passed; supersedes historical container-only evidence |
| Mode inheritance/isolation | Action target inherits light into dark, then stores explicit dark without changing light | Passed |
| Focus-state slot | Product-name focus color applies only while the real input is focused and returns to native color on blur | Passed |
| Background isolation | Action button background remains native after foreground edit | Passed |
| Variant/state separation | Primary and secondary button variants and hover states use separate controls and computed colors | Passed |
| Persistence/reset/undo | Parameterized store lifecycle tests cover four global targets plus primary variant/hover state; browser reload/reset/undo/redo covers action button | Passed |
| Fully-explicit serialization | Full builder suite exercises materialization after adding button foreground controls | Passed |
| Icon spillover | No new icon mapping or icon selector added | Preserved by design; dedicated icon assertion still outstanding |
| Label selector security | Registry accepts only `.fi-*` chains plus quoted `for="form.<id>"`; malformed attributes, combinators, and script-like selectors are rejected | Passed by `theme-registry-validation.spec.ts` |
| Modal content projection | Compose browser computes `rgb(190, 18, 60)` on open `.fi-modal-content` | Passed |
| Modal heading isolation | Compose browser computes `rgb(190, 18, 60)` on `.fi-modal-heading` while `.fi-modal-content` remains native | Passed |
| Notification text projection | Compose browser computes `rgb(37, 99, 235)` on `.fi-no-notification .fi-no-notification-text` | Passed |
| Success notification isolation | Compose browser computes `rgb(37, 99, 235)` on the success text descendant while `.fi-no` remains native | Passed |
| Product reference isolation | Compose browser computes `rgb(22, 163, 74)` on `.fi-ftb-product-reference` while product-name input remains native | Passed |
| Placeholder slot | Compose browser computes `rgb(190, 18, 60)` through the real `::placeholder` pseudo-element | Passed |
| Helper-text slot | Compose browser computes `rgb(37, 99, 235)` on the fixture-owned helper text while the input remains independent | Passed |
| Validation-error slot | Compose browser computes `rgb(22, 163, 74)` on the real required validation message | Passed |
| Shared Select/Textarea/ToggleButtons projection | Compose browser computes `rgb(190, 18, 60)`, `rgb(37, 99, 235)`, and `rgb(22, 163, 74)` on fixture-owned text surfaces | Passed |
| DatePicker projection | Compose browser computes `rgb(190, 18, 60)` on the fixture-owned DatePicker input | Passed |
| Sidebar label isolation | Compose browser computes `rgb(124, 58, 237)` on `.fi-sidebar-item-label` while the sibling icon remains native | Passed |
| Global search projection | Compose browser computes `rgb(190, 18, 60)` on `.fi-global-search-field .fi-input`; reset restores the captured native color | Passed |
| Global search result projection | Compose browser computes `rgb(190, 18, 60)` on heading/details/label/value leaves, then isolates dark heading `rgb(37, 99, 235)` from dark details | Passed |
| MCP discovery/read/preview | Stdio MCP discovers registry-backed text targets, reads light/dark values, and requires browser confirmation for set/reset | Passed by `ftb-056-text-target-mcp.spec.ts` |
| MCP authorization | Forged pairing ID returns `pairing_required` without staging an operation | Passed by `ftb-056-text-target-mcp.spec.ts` |
| MCP reset and mode isolation | Light and dark modal values remain independent; dark reset inherits light value | Passed by `ftb-056-text-target-mcp.spec.ts` and `theme-relay-intent.spec.ts` |
| MCP lock isolation | Lock inventory exposes encoded modal semantic identity; lock preview applies only that identity | Passed by `ftb-056-text-target-mcp.spec.ts`; locked mutation rejection remains covered by existing batch MCP tests |
| MCP stale revalidation | Canonical confirmation unit rejects stale revisions before apply; existing stdio batch suite covers browser stale flow | No new target-specific browser assertion; shared seam coverage passed |
