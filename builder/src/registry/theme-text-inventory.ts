export type TextCoverageStatus = 'fixture-verified' | 'component-verified' | 'application-wide-verified' | 'not-applicable' | 'unverified' | 'nonregistry-unverified' | 'non-text'

export const fixtureVerifiedTextTargetIds: readonly string[] = [
  'action.button',
  'button.primary',
  'button.secondary',
  'dashboard.chart',
  'dashboard.stats',
  'dashboard.table',
  'form.product-name',
  'form.product-name-label',
  'form.product-reference',
  'form.contact-phone-placeholder',
  'form.control.select',
  'form.control.radio',
  'form.control.date',
  'form.control.file-upload',
  'form.control.key-value',
  'form.control.builder',
  'form.control.checkbox-list',
  'form.control.checkbox',
  'form.control.markdown-editor',
  'form.control.rich-editor',
  'form.control.one-time-code',
  'form.control.modal-table-select',
  'form.control.slider',
  'form.control.tags-input',
  'form.control.color-picker',
  'form.layout.repeater',
  'form.layout.tabs',
  'form.layout.text',
  'form.layout.unordered-list',
  'form.layout.wizard',
  'form.section',
  'form.control.code-editor',
  'form.control.text',
  'form.field',
  'form.layout.actions',
  'form.layout.callout',
  'form.layout.empty-state',
  'form.layout.fieldset',
  'form.layout.form',
  'form.layout.fused-group',
  'form.layout.grid',
  'form.control.textarea',
  'form.control.toggle-buttons',
  'form.control.toggle',
  'form.field.help',
  'form.validation.error',
  'infolist.entry.text',
  'modal.content',
  'modal.heading',
  'modal.footer',
  'navigation.global-search',
  'navigation.global-search.result-heading',
  'navigation.global-search.result-details',
  'navigation.global-search.result-detail-label',
  'navigation.global-search.result-detail-value',
  'navigation.sidebar-badge',
  'navigation.sidebar-label',
  'navigation.sidebar.group-label',
  'notification.item',
  'notification.success.item',
  'table.cell.text',
  'table.cell.image',
  'table.header',
  'table.header-cell',
  'infolist.entry.key-value',
  'infolist.entry.repeatable',
  'infolist.layout.flex',
  'navigation.login',
  'navigation.profile-menu',
  'navigation.topbar.navigation-text',
  'widget.custom',
  'dashboard.stats.stat',
  'account.widget',
  'filament-info.widget',
  'form.layout.flex',
  'infolist.entry.code',
  'support.badge',
  'support.breadcrumbs',
  'support.input',
  'support.link',
  'support.pagination',
  'support.tooltip',
]

/** Compatibility alias for existing registry/editor tests; this is not completeness evidence. */
export const promotedTextTargetIds: readonly string[] = fixtureVerifiedTextTargetIds

/** A component is verified when its selector and behavior are intentionally scoped to one product component. */
export const componentVerifiedTextTargetIds: readonly string[] = [
  'form.product-name',
  'form.product-name-label',
  'form.product-reference',
  'form.contact-phone-placeholder',
]

/** A family is application-wide verified only after representative instances beyond one fixture are covered. */
export const applicationWideVerifiedTextTargetIds: readonly string[] = ['widget.custom', 'dashboard.stats.stat', 'account.widget', 'filament-info.widget', 'form.layout.flex', 'infolist.entry.code', 'support.badge', 'support.breadcrumbs', 'support.input', 'support.link', 'support.pagination', 'support.tooltip', 'form.control.text', 'form.control.builder', 'form.layout.tabs', 'navigation.sidebar-label', 'navigation.sidebar.group-label', 'navigation.global-search', 'navigation.global-search.result-heading', 'navigation.global-search.result-details', 'navigation.global-search.result-detail-label', 'navigation.global-search.result-detail-value', 'navigation.sidebar-badge', 'navigation.topbar.navigation-text', 'modal.content', 'modal.heading', 'modal.footer', 'notification.item', 'notification.success.item', 'dashboard.stats', 'dashboard.table', 'table.cell.text', 'table.cell.image', 'table.header', 'table.header-cell', 'infolist.entry.text', 'infolist.entry.key-value', 'infolist.entry.repeatable', 'infolist.layout.flex', 'navigation.login', 'navigation.profile-menu', 'action.button', 'button.primary', 'button.secondary', 'dashboard.chart', 'form.control.select', 'form.control.textarea', 'form.control.toggle-buttons', 'form.control.toggle', 'form.validation.error', 'form.control.radio', 'form.control.date', 'form.control.file-upload', 'form.control.key-value', 'form.control.checkbox-list', 'form.control.code-editor', 'form.control.checkbox', 'form.control.markdown-editor', 'form.control.rich-editor', 'form.control.one-time-code', 'form.control.modal-table-select', 'form.control.slider', 'form.control.tags-input', 'form.control.color-picker', 'form.layout.repeater', 'form.layout.text', 'form.layout.unordered-list', 'form.layout.wizard', 'form.section', 'form.field', 'form.field.help', 'form.layout.actions', 'form.layout.callout', 'form.layout.empty-state', 'form.layout.fieldset', 'form.layout.form', 'form.layout.fused-group', 'form.layout.grid']

export const inventoryOnlyTextTargetIds: readonly string[] = [
]

/** Not applicable when the demo configuration cannot render the native target. */
export const notApplicableTextTargetIds: readonly string[] = [
  // Source: tenant-menu.blade.php requires filament()->getTenant()/getSwitchableTenants(); config: demo has no panel tenancy, tenant model, current tenant, or switchable tenant URLs.
  'navigation.tenant-switcher',
]

export const nonTextTargetIds: readonly string[] = [
  'action.group',
  'dashboard.stats.sparkline',
  'global.primary',
  'form.layout.image',
  'form.layout.icon',
  'infolist.entry.color',
  'infolist.entry.icon',
  'infolist.entry.image',
  'modal.window',
  'navigation.sidebar',
  'navigation.topbar',
  'notification.container',
  'table.container',
  'support.avatar',
  'support.dropdown',
  'support.icon-button',
  'support.icon',
  'support.loading-indicator',
  'support.loading-section',
]

export const nonRegistryTextTargetIds: readonly string[] = [
]

export const nonRegistryNonTextTargetIds: readonly string[] = [
  'navigation.profile-menu.trigger-text',
  'navigation.login.content',
]

export const textInventoryTargetIds: readonly string[] = [...promotedTextTargetIds, ...inventoryOnlyTextTargetIds, ...notApplicableTextTargetIds]
export const registryCoverageTargetIds: readonly string[] = [...textInventoryTargetIds, ...nonTextTargetIds]
export const openTextCoverageTargetIds: readonly string[] = [
  ...fixtureVerifiedTextTargetIds.filter((id: string): boolean => !applicationWideVerifiedTextTargetIds.includes(id) && !componentVerifiedTextTargetIds.includes(id)),
  ...inventoryOnlyTextTargetIds,
  ...nonRegistryTextTargetIds,
]

export const textCoverageStatusById: Readonly<Record<string, TextCoverageStatus>> = Object.freeze({
  ...Object.fromEntries(fixtureVerifiedTextTargetIds.map((id: string): [string, TextCoverageStatus] => [id, 'fixture-verified'])),
  ...Object.fromEntries(componentVerifiedTextTargetIds.map((id: string): [string, TextCoverageStatus] => [id, 'component-verified'])),
  ...Object.fromEntries(applicationWideVerifiedTextTargetIds.map((id: string): [string, TextCoverageStatus] => [id, 'application-wide-verified'])),
  ...Object.fromEntries(inventoryOnlyTextTargetIds.map((id: string): [string, TextCoverageStatus] => [id, 'unverified'])),
  ...Object.fromEntries(notApplicableTextTargetIds.map((id: string): [string, TextCoverageStatus] => [id, 'not-applicable'])),
  ...Object.fromEntries(nonRegistryTextTargetIds.map((id: string): [string, TextCoverageStatus] => [id, 'nonregistry-unverified'])),
  ...Object.fromEntries([...nonTextTargetIds, ...nonRegistryNonTextTargetIds].map((id: string): [string, TextCoverageStatus] => [id, 'non-text'])),
})
