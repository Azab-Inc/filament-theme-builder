import type { ThemeStateInput, ThemeScope } from '@/models/theme.model'
import type { SemanticMapping } from '@/models/vanilla-css-export-semantic-mapping.model'
import { SUPPORTED_PSEUDO_STATES } from '@/models/theme-registry.model'
import { createThemeRegistry } from '@/registry/theme-registry'
import { projectPadding } from '@/utils/padding-projection'
import { userTokenCssValue } from '@/utils/user-token-css'
import { projectBorderEdges } from '@/utils/border-edge-projection'
import type { RegistryEntry, RegistryControl } from '@/models/theme-registry.model'
import { CHART_APPEARANCE_CONTROLS } from '@/registry/chart-appearance-catalog'
import { validateThemeOverride } from '@/utils/theme-override-validation'
import type { ChartAppearanceControl } from '@/models/chart-appearance-control.model'

const semanticMappings: Map<string, SemanticMapping> = new Map<string, SemanticMapping>([
  ['button.primary\u0000background', { selector: '.fi-btn.fi-color-primary', globalSelector: '.fi-btn', componentSelector: '.fi-btn', property: 'background-color' }],
  ['button.secondary\u0000background', { selector: '.fi-btn.fi-outlined', globalSelector: '.fi-btn', componentSelector: '.fi-btn', property: 'background-color' }],
  ['button.primary\u0000color', { selector: '.fi-btn.fi-color-primary', globalSelector: '.fi-btn', componentSelector: '.fi-btn', property: 'color' }],
  ['button.secondary\u0000color', { selector: '.fi-btn.fi-outlined', globalSelector: '.fi-btn', componentSelector: '.fi-btn', property: 'color' }],
  ['form.product-name\u0000background', { selector: '[id="form.product_name"]', globalSelector: '[id="form.product_name"]', componentSelector: '[id="form.product_name"]', property: 'background-color' }],
  ['form.product-name\u0000color', { selector: '[id="form.product_name"]', globalSelector: '[id="form.product_name"]', componentSelector: '[id="form.product_name"]', property: 'color' }],
  ['form.product-name-label\u0000color', { selector: '.fi-fo-field-label[for="form.product_name"]', componentSelector: '.fi-fo-field-label[for="form.product_name"]', property: 'color' }],
  ['form.product-reference\u0000color', { selector: '.fi-ftb-product-reference', property: 'color' }],
  ['form.contact-phone-placeholder\u0000color', { selector: '.fi-ftb-contact-phone::placeholder', property: 'color' }],
  ['form.control.select\u0000color', { selector: '.fi-fo-select.fi-fo-select-native .fi-select-input', property: 'color' }],
  ['form.control.radio\u0000color', { selector: '.fi-fo-radio', property: 'color' }],
  ['form.control.date\u0000color', { selector: '.fi-fo-date-time-picker', property: 'color' }],
  ['form.control.file-upload\u0000color', { selector: '.fi-fo-file-upload', property: 'color' }],
  ['form.control.key-value\u0000color', { selector: '.fi-fo-key-value', property: 'color' }],
  ['form.control.builder\u0000color', { selector: '.fi-fo-builder .fi-fo-builder-item-header-label, .fi-fo-builder .fi-fo-field-label-content', property: 'color' }],
  ['form.control.checkbox-list\u0000color', { selector: '.fi-fo-checkbox-list-option-label, .fi-fo-checkbox-list-option-description', property: 'color' }],
  ['form.control.code-editor\u0000color', { selector: '.fi-fo-code-editor .cm-content', property: 'color' }],
  ['form.control.checkbox\u0000color', { selector: '.fi-checkbox-input + .fi-fo-field-label-content', property: 'color' }],
  ['form.control.markdown-editor\u0000color', { selector: '.fi-fo-markdown-editor .CodeMirror-code', property: 'color' }],
  ['form.control.rich-editor\u0000color', { selector: '.fi-fo-rich-editor-content', property: 'color' }],
  ['form.control.one-time-code\u0000color', { selector: '.fi-one-time-code-input-digit', property: 'color' }],
  ['form.control.modal-table-select\u0000color', { selector: '.fi-fo-modal-table-select-placeholder', property: 'color' }],
  ['form.control.slider\u0000color', { selector: '.fi-fo-slider .noUi-value, .fi-fo-slider .noUi-tooltip', property: 'color' }],
  ['form.control.tags-input\u0000color', { selector: '.fi-fo-tags-input .fi-badge-label', property: 'color' }],
  ['form.control.color-picker\u0000color', { selector: '.fi-fo-color-picker .fi-input', property: 'color' }],
  ['form.layout.repeater\u0000color', { selector: '.fi-fo-repeater-item-header-label', property: 'color' }],
  ['form.layout.tabs\u0000color', { selector: '.fi-tabs-item-label', property: 'color' }],
  ['form.layout.text\u0000color', { selector: '.fi-sc-text:not(.fi-fo-field-content-col .fi-sc-text)', property: 'color' }],
  ['form.layout.unordered-list\u0000color', { selector: '.fi-sc-unordered-list > li > .fi-sc-text', property: 'color' }],
  ['form.layout.wizard\u0000color', { selector: '.fi-sc-wizard-header-step-label, .fi-sc-wizard-header-step-description', property: 'color' }],
  ['form.section\u0000color', { selector: '.fi-section-header-heading, .fi-section-header-description', property: 'color' }],
  ['form.control.text\u0000color', { selector: '.fi-fo-text-input .fi-input', property: 'color' }],
  ['form.field\u0000color', { selector: '.fi-fo-field', property: 'color' }],
  ['form.layout.actions\u0000color', { selector: '.fi-sc-actions', property: 'color' }],
  ['form.layout.callout\u0000color', { selector: '.fi-callout', property: 'color' }],
  ['form.layout.empty-state\u0000color', { selector: '.fi-empty-state', property: 'color' }],
  ['form.layout.fieldset\u0000color', { selector: '.fi-fieldset', property: 'color' }],
  ['form.layout.form\u0000color', { selector: '.fi-sc.fi-grid', property: 'color' }],
  ['form.layout.fused-group\u0000color', { selector: '.fi-sc-fused-group', property: 'color' }],
  ['form.layout.grid\u0000color', { selector: 'div > .fi-grid.fi-sc', property: 'color' }],
  ['form.control.textarea\u0000color', { selector: '.fi-fo-textarea', property: 'color' }],
  ['form.control.toggle-buttons\u0000color', { selector: '.fi-fo-toggle-buttons', property: 'color' }],
  ['form.control.toggle\u0000color', { selector: '.fi-fo-toggle', property: 'color' }],
  ['form.field.help\u0000color', { selector: '.fi-fo-field-content-col .fi-sc-text', property: 'color' }],
  ['form.validation.error\u0000color', { selector: '.fi-fo-field-wrp-error-message', property: 'color' }],
  ['modal.content\u0000color', { selector: '.fi-modal-content', property: 'color' }],
  ['modal.footer\u0000color', { selector: '.fi-modal-footer > :not(.fi-modal-footer-actions)', property: 'color' }],
  ['modal.heading\u0000color', { selector: '.fi-modal-heading', property: 'color' }],
  ['action.button\u0000color', { selector: '.fi-btn, .fi-dropdown-list-item', property: 'color' }],
  ['table.header\u0000color', { selector: '.fi-ta-header', property: 'color' }],
  ['table.header-cell\u0000color', { selector: '.fi-ta-header-cell', property: 'color' }],
  ['table.cell.text\u0000color', { selector: '.fi-ta-text', property: 'color' }],
  ['table.cell.image\u0000color', { selector: '.fi-ta-image-limited-remaining-text', property: 'color' }],
  ['navigation.sidebar-badge\u0000color', { selector: '.fi-sidebar-item-badge-ctn .fi-badge', property: 'color' }],
  ['navigation.sidebar-label\u0000color', { selector: '.fi-sidebar-item-label', property: 'color' }],
  ['navigation.sidebar.group-label\u0000color', { selector: '.fi-sidebar-group-label', property: 'color' }],
  ['navigation.global-search\u0000color', { selector: '.fi-global-search-field .fi-input', property: 'color' }],
  ['navigation.global-search.result-heading\u0000color', { selector: '.fi-global-search-result-heading', property: 'color' }],
  ['navigation.global-search.result-details\u0000color', { selector: '.fi-global-search-result-details', property: 'color' }],
  ['navigation.global-search.result-detail-label\u0000color', { selector: '.fi-global-search-result-detail-label', property: 'color' }],
  ['navigation.global-search.result-detail-value\u0000color', { selector: '.fi-global-search-result-detail-value', property: 'color' }],
  ['notification.item\u0000color', { selector: '.fi-no-notification .fi-no-notification-text', property: 'color' }],
  ['notification.success.item\u0000color', { selector: '.fi-no-notification.fi-status-success .fi-no-notification-text', property: 'color' }],
  ['dashboard.table\u0000color', { selector: '.fi-wi-table .fi-ta-text', property: 'color' }],
  ['dashboard.stats\u0000color', { selector: '.fi-wi-stats-overview-stat-value', property: 'color' }],
  ['dashboard.chart\u0000color', { selector: '.fi-wi-chart-text-color', property: 'color' }],
  ['infolist.entry.text\u0000color', { selector: '.fi-in-text', property: 'color' }],
  ['infolist.entry.key-value\u0000color', { selector: '.fi-in-key-value th, .fi-in-key-value td', property: 'color' }],
  ['infolist.entry.repeatable\u0000color', { selector: '.fi-in-repeatable .fi-in-text, .fi-in-table-repeatable .fi-in-text', property: 'color' }],
  ['infolist.layout.flex\u0000color', { selector: '.fi-sc-flex > .fi-growable:not(:has(.fi-in-text)) > span', property: 'color' }],
  ['navigation.login\u0000color', { selector: '.fi-simple-header-heading, .fi-simple-header-subheading', property: 'color' }],
  ['navigation.profile-menu\u0000color', { selector: '.fi-user-menu-trigger-text, .fi-user-menu .fi-dropdown-list-item-label', property: 'color' }],
  ['navigation.topbar.navigation-text\u0000color', { selector: '.fi-topbar-item-label', property: 'color' }],
  ['support.badge\u0000color', { selector: '.fi-badge', property: 'color' }],
  ['support.breadcrumbs\u0000color', { selector: '.fi-breadcrumbs', property: 'color' }],
  ['support.input\u0000color', { selector: '.fi-input', property: 'color' }],
  ['support.link\u0000color', { selector: '.fi-link', property: 'color' }],
  ['support.pagination\u0000color', { selector: '.fi-pagination', property: 'color' }],
  ['support.tooltip\u0000background', { selector: '.tippy-box', property: '--tippy-background-color' }],
  ['support.tooltip\u0000color', { selector: '.tippy-box', property: 'color' }],
  ['global.primary\u0000primary', { selector: '.fi-color-primary', property: 'color' }],
])
CHART_APPEARANCE_CONTROLS.forEach((control: ChartAppearanceControl): void => { semanticMappings.set(`${control.targetId}\u0000${control.id}`, { selector: control.selector, property: control.property }) })
const scopeOrder: Readonly<Record<ThemeScope, number>> = { global: 0, component: 1, variant: 2, state: 3 }

export function renderSemanticOverrides(theme: ThemeStateInput, errors: string[]): string {
  const semantic: string = theme.overrides.slice().sort((left, right) => semanticOverrideKey(left).localeCompare(semanticOverrideKey(right)))
    .flatMap((override) => {
      const mapping = semanticMappings.get(`${override.targetId}\u0000${override.controlId}`)
      if (!mapping) { errors.push(`Unsupported semantic override: ${override.targetId}.${override.controlId}`); return [] }
       const chartControl: boolean = CHART_APPEARANCE_CONTROLS.some((control: ChartAppearanceControl): boolean => control.targetId === override.targetId && control.id === override.controlId)
       if (chartControl ? !validateThemeOverride(override, createThemeRegistry()).valid : (override.value !== undefined && typeof override.value !== 'string') || (override.darkValue !== undefined && typeof override.darkValue !== 'string')) { errors.push(`Unsupported semantic override value: ${override.targetId}.${override.controlId}`); return [] }
       try {
          const lightValue = override.value === undefined ? undefined : userTokenCssValue(String(override.value), theme.foundations.userTokens)
          if (lightValue === null) throw new Error('Unknown named color in semantic override')
          const light = lightValue === undefined ? '' : `${modeSelector('light', semanticSelector(override, mapping))} { ${mapping.property}: ${lightValue} !important; }`
          const darkValue = override.darkValue ?? override.value
          const darkCss = darkValue === undefined ? undefined : userTokenCssValue(String(darkValue), theme.foundations.userTokens)
          if (darkCss === null) throw new Error('Unknown named color in semantic override')
          const dark = darkCss === undefined ? '' : `${modeSelector('dark', semanticSelector(override, mapping))} { ${mapping.property}: ${darkCss} !important; }`
         return [light, dark].filter(Boolean)
       }
      catch (error) { errors.push(error instanceof Error ? error.message : 'Unsupported semantic override'); return [] }
     }).filter(Boolean).join('\n')
     const padding = theme.schemaVersion >= 5 ? renderPadding(theme as unknown as import('@/models/theme.model').ThemeStateCurrent, errors) : ''
   const border = theme.schemaVersion >= 8 ? (['light', 'dark'] as const).flatMap((mode) => projectBorderEdges(theme as import('@/models/theme.model').ThemeStateCurrent, mode).map((rule) => `${rule.selector} { ${Object.entries(rule.declarations).map(([property, value]) => `${property}: ${value} !important;`).join(' ')} }`)).join('\n') : ''
   return [semantic, padding, border].filter(Boolean).join('\n')
}

function modeSelector(mode: 'light' | 'dark', selector: string): string {
  return `:where(html${mode === 'dark' ? '.dark' : ':not(.dark)'}) ${selector}`
}

function renderPadding(theme: import('@/models/theme.model').ThemeStateCurrent, errors: string[]): string {
  try {
    return projectPadding(theme, createThemeRegistry()).rules
      .map((rule) => `${rule.selector} { ${Object.entries(rule.declarations).map(([edge, value]) => `padding-${edge}: ${value} !important;`).join(' ')} }`)
      .join('\n')
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'Padding export failed')
    return ''
  }
}

function semanticSelector(override: ThemeStateInput['overrides'][number], mapping: SemanticMapping): string {
  const registryEntry: RegistryEntry | undefined = createThemeRegistry().entries.find(({ id }: RegistryEntry): boolean => id === override.targetId)
  const control: RegistryControl | undefined = registryEntry?.controls.find(({ id }: RegistryControl): boolean => id === override.controlId)
  if (control?.controlKind === 'renderer' || control?.controlKind === 'runtime-config' || control?.supportLevel === 'unverified') throw new Error(`Non-CSS semantic control: ${override.targetId}.${override.controlId}`)
  let baseSelector: string = override.scope === 'global' ? mapping.globalSelector ?? mapping.selector
     : override.scope === 'component' ? mapping.componentSelector ?? mapping.selector : mapping.selector
  if ((override.scope === 'variant' || override.scope === 'state') && override.variantId) {
    const variantSelector: string | undefined = registryEntry?.variantSelectors?.[override.variantId]
    if (!variantSelector) throw new Error(`Unsupported semantic override variant: ${override.targetId}.${override.variantId}`)
    baseSelector = variantSelector
  }
  if (override.scope !== 'state') return baseSelector
  if (!override.stateId || !registryEntry?.states.includes(override.stateId) || (override.stateId !== 'default' && !(SUPPORTED_PSEUDO_STATES as readonly string[]).includes(override.stateId))) {
    throw new Error(`Unsupported semantic override state: ${override.targetId}.${override.controlId}.${override.stateId ?? 'missing'}`)
  }
  const suffix: string | undefined = registryEntry.stateSelectors?.[override.stateId]
  if (suffix === undefined) throw new Error(`Unsupported semantic override state: ${override.stateId}`)
  return `${baseSelector}${suffix}`
}

function semanticOverrideKey(override: ThemeStateInput['overrides'][number]): string {
  return [override.targetId, override.controlId, scopeOrder[override.scope], override.componentId ?? '', override.variantId ?? '', override.stateId ?? ''].join('\u0000')
}
