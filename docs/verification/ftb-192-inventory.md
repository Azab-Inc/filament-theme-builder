# FTB-192 preflight target inventory and acceptance-level model

- Issue: GitHub [#194](https://github.com/Azab-Inc/filament-theme-builder/issues/194) / local `TICKETS.md#ftb-192`
- Parent: [#39](https://github.com/Azab-Inc/filament-theme-builder/issues/39)
- Baseline: `dev` at `9bd766c`; manifest counts `0 supported / 79 partial / 55 missing / 0 not-applicable`
- Scope: 35 fixed IDs in S1 widgets/charts (12), S2 layouts (15), S4 infolists (8)
- Preflight baseline manifest status in scope: **27 partial / 8 missing**
- Proposed acceptance-level model in scope at preflight: **35 open / 0 blocked / 0 verified / 0 approved not-applicable**
- Outcome (2026-12-29): all 35 rows resolved as verified `supported`; canonical ledger now **35 supported / 52 partial / 47 missing / 0 not-applicable**; no row required `not-applicable`.
- Approved batch-A decisions from #194 supersede the earlier provisional blocked levels for chart entries and `infolist.entry.code`: chart axes/legend retain CSS/Inspector coverage with documented non-goal limits; chart series promotes renderer/advanced-path coverage without a DOM selector; adding the Filament CodeEntry runtime dependency (`phiki/phiki`, required by installed `filament/infolists` `CodeEntry`) is approved with a real fixture/evidence.

| Coverage ID | Slice | Manifest status | Proposed level | Required resolution |
| --- | --- | --- | --- | --- |
| `widget.custom` | S1 | missing | open | Add registry/control coverage and a real custom-view widget fixture with light/dark, screenshot and export/MCP evidence. |
| `dashboard.chart` | S1 | partial | open | Re-audit FTB-072–075 CSS/renderer/Inspector/PHP export; promote after closing remaining variant/state evidence. |
| `dashboard.chart.series` | S1 | missing | open | Approved: promote renderer/advanced-path coverage without inventing a DOM selector; record runtime/export evidence. |
| `dashboard.chart.axes` | S1 | missing | open | Approved: retain CSS/Inspector coverage and record axis display/ticks as non-goal/limitation evidence. |
| `dashboard.chart.legend` | S1 | partial | open | Approved: retain CSS/Inspector coverage and record legend position/labels as non-goal/limitation evidence. |
| `dashboard.chart.tooltip` | S1 | partial | open | Complete enabled/disabled and border on/off variant/state coverage and evidence. |
| `dashboard.stats` | S1 | partial | open | Extend from stat-value selector to columns, headings and widget variants with evidence. |
| `dashboard.stats.stat` | S1 | missing | open | Add stat item root/color/icon/description/placeholder coverage and fixture evidence. |
| `dashboard.stats.sparkline` | S1 | partial | open | Complete fill/tension/border-width controls, light/dark, screenshot and applicable MCP/actual-client evidence. |
| `dashboard.table` | S1 | partial | open | Extend from nested text selector to declared table variants/controls with fixture evidence. |
| `account.widget` | S1 | missing | open | Add registry/control coverage and a real account-widget fixture with evidence. |
| `filament-info.widget` | S1 | missing | open | Add registry/control coverage and a real Filament info-widget fixture with evidence. |
| `form.section` | S2 | partial | open | Complete contained/aside/compact/secondary/collapsible/divided/header/footer/color variants and collapsed state. |
| `form.layout.callout` | S2 | partial | open | Complete color/icon/footer variants and controls. |
| `form.layout.empty-state` | S2 | partial | open | Complete contained/compact/color/icon-background variants and controls. |
| `form.layout.fieldset` | S2 | partial | open | Complete contained/label-hidden variants and controls. |
| `form.layout.flex` | S2 | missing | open | Add registry/control coverage and fixture for direction/dense/wrap/align/justify/gap/responsive variants. |
| `form.layout.form` | S2 | partial | open | Complete dense variant and controls. |
| `form.layout.fused-group` | S2 | partial | open | Complete columns/invalid variants and state evidence. |
| `form.layout.grid` | S2 | partial | open | Complete columns/direction/order/start/responsive variants and controls. |
| `form.layout.icon` | S2 | partial | open | Complete size/color variants and controls. |
| `form.layout.image` | S2 | partial | open | Complete size/alignment/circular variants and controls. |
| `form.layout.text` | S2 | partial | open | Complete size/weight/color/badge/copyable variants and controls. |
| `form.layout.unordered-list` | S2 | partial | open | Complete size/bulleted variants and controls. |
| `form.layout.tabs` | S2 | partial | open | Complete contained/vertical variants, active state and controls. |
| `form.layout.wizard` | S2 | partial | open | Complete contained/vertical variants, active/completed states and controls. |
| `form.layout.actions` | S2 | partial | open | Complete alignment/vertical/sticky/full-width variants and controls. |
| `infolist.entry.text` | S4 | partial | open | Complete size/weight/color/badge/bulleted/numeric/copyable/placeholder variants and evidence. |
| `infolist.entry.icon` | S4 | partial | open | Complete size/color variants and controls. |
| `infolist.entry.image` | S4 | partial | open | Complete circular/stacked/size variants and controls. |
| `infolist.entry.color` | S4 | partial | open | Complete copyable variant and controls. |
| `infolist.entry.code` | S4 | missing | open | Approved dependency: install compatible `phiki/phiki` runtime, add `CodeEntry` fixture, `.fi-in-code` coverage/evidence, and remove the forced-blocked component-inventory rule. |
| `infolist.entry.key-value` | S4 | partial | open | Complete inline-label variant and controls. |
| `infolist.entry.repeatable` | S4 | partial | open | Complete table-repeatable/contained variants and controls. |
| `infolist.layout.flex` | S4 | partial | open | Complete container direction/dense/wrap/align/justify variants and controls. |

No row is pre-approved as `not-applicable`; any such disposition requires installed-source/runtime evidence and explicit approval. All 35 rows must end resolved as verified `supported` or approved justified `not-applicable` before batch closure.
