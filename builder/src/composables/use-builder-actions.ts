import type { BuilderState } from './use-builder-state'
import type { IconPackName, ResourceIconKey } from '@/models/icons.model'
import type { PanelBrandingSetting } from '@/models/panel-branding.model'
import type { BrandingSettingChange } from '@/components/branding-settings-panel.model'
import type { SemanticComponentRow } from '@/components/semantic-component-controls.model'
import type { ResolveRequest, ThemeOverride, ThemeScope } from '@/models/theme.model'
import type { RawVisualProperty } from '@/models/raw-overrides.model'
import type { ThemeMode } from '@/models/foundations.model'
import type { RawPropertyChange, RawPropertyReset, RawSelectorChange } from '@/components/advanced-raw-inspector.dto'
import { validateRawSelector } from '@/utils/raw-override-validation'
import { ICON_PACK_NAMES, RESOURCE_ICON_KEYS, ICON_PACK_PRESETS } from '@/registry/icon-registry'
import { computed, nextTick, type ComputedRef } from 'vue'
import { selectorForInspectorState, type InspectorVisualState } from '@/utils/raw-inspector-state'
import { isColorFieldValueValid } from '@/utils/color-field-validation'
import { validateUniqueElementId } from '@/utils/unique-element-id-validation'
import type { InspectorTargetEvidence } from '@/utils/inspector-protocol'
import type { ChartInspectorTargetChoice } from '@/models/chart-inspector-target-choice.model'
import type { ChartInspectorTarget } from '@/models/chart-inspector-target.model'
import type { ChartInspectorTargetGroup } from '@/models/chart-inspector-target-group.model'
import { chartInspectorTargetGroup, parseChartSeriesInspectorIndex, resolveChartInspectorTargetChoice } from '@/utils/chart-inspector-targets'
import type { RegistryControl, RegistryEntry } from '@/models/theme-registry.model'
import type { CustomCssValidationResult } from '@/models/custom-css-validation-result.model'

export function useBuilderActions(state: BuilderState) {
  const iconOptions = ['heroicon-o-cube', 'heroicon-o-star', 'heroicon-o-bolt', 'heroicon-o-heart', 'heroicon-o-check-circle', 'heroicon-s-cube', 'heroicon-s-star', 'heroicon-s-bolt', 'heroicon-s-heart', 'heroicon-s-check-circle', 'heroicon-m-cube', 'heroicon-m-star', 'heroicon-m-bolt', 'heroicon-m-heart', 'heroicon-m-check-circle']
  const iconPreviews = computed(() => Object.fromEntries(RESOURCE_ICON_KEYS.map((key) => [key, state.theme.theme.icons.overrides[key] ?? ICON_PACK_PRESETS[state.theme.theme.icons.pack][key]])) as Record<ResourceIconKey, string>)
  const productNameTarget = { targetId: 'form.product-name', controlId: 'background' } as const
  const productNameTextTarget: { readonly targetId: string; readonly controlId: string } = { targetId: 'form.product-name', controlId: 'color' }
  const productNameContext = { componentId: 'form', variantId: 'default', stateId: 'focus' } as const
  const productNameScopes: ReadonlyArray<{ scope: ThemeScope; label: string }> = [{ scope: 'global', label: 'Global' }, { scope: 'component', label: 'Component' }, { scope: 'variant', label: 'Variant' }, { scope: 'state', label: 'State (focus)' }]
  const semanticTextTargetDefinitions: ReadonlyArray<{
    readonly targetId: string
    readonly label: string
    readonly fieldId: string
    readonly scopes: ReadonlyArray<{ scope: ThemeScope; label: string }>
    readonly context?: { readonly componentId: string; readonly variantId?: string; readonly stateId?: string }
  }> = [
    { targetId: productNameTextTarget.targetId, label: 'Product name', fieldId: 'product-name', scopes: productNameScopes, context: productNameContext },
    { targetId: 'form.product-name-label', label: 'Product name field label', fieldId: 'product-name-label', scopes: [{ scope: 'global', label: 'Global' }], context: { componentId: 'form', variantId: 'default' } },
    { targetId: 'button.primary', label: 'Primary button', fieldId: 'button-primary', scopes: [{ scope: 'global', label: 'Global' }, { scope: 'component', label: 'Component' }, { scope: 'variant', label: 'Variant (primary)' }, { scope: 'state', label: 'State (hover)' }], context: { componentId: 'button', variantId: 'primary', stateId: 'hover' } },
    { targetId: 'button.secondary', label: 'Secondary button', fieldId: 'button-secondary', scopes: [{ scope: 'global', label: 'Global' }, { scope: 'component', label: 'Component' }, { scope: 'variant', label: 'Variant (secondary)' }, { scope: 'state', label: 'State (hover)' }], context: { componentId: 'button', variantId: 'secondary', stateId: 'hover' } },
     { targetId: 'modal.content', label: 'Modal content', fieldId: 'modal-content', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'modal.footer', label: 'Modal footer slot text', fieldId: 'modal-footer', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'modal.heading', label: 'Modal heading', fieldId: 'modal-heading', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'action.button', label: 'Action button', fieldId: 'action-button', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'notification.item', label: 'Notification item', fieldId: 'notification-item', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'notification.success.item', label: 'Success notification item', fieldId: 'notification-success-item', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'dashboard.stats', label: 'Dashboard stats', fieldId: 'dashboard-stats', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'dashboard.table', label: 'Dashboard table', fieldId: 'dashboard-table', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'dashboard.chart', label: 'Dashboard chart text', fieldId: 'dashboard-chart-text', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'infolist.entry.text', label: 'Infolist text entry', fieldId: 'infolist-entry-text', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'infolist.entry.key-value', label: 'Infolist key-value text', fieldId: 'infolist-entry-key-value', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'infolist.entry.repeatable', label: 'Infolist repeatable text', fieldId: 'infolist-entry-repeatable', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'infolist.layout.flex', label: 'Infolist Flex raw text', fieldId: 'infolist-layout-flex', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'form.product-reference', label: 'Product reference', fieldId: 'product-reference', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'form.contact-phone-placeholder', label: 'Contact phone placeholder', fieldId: 'form-contact-phone-placeholder', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'form.control.select', label: 'Order status select', fieldId: 'form-control-select', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'form.control.radio', label: 'Preferred contact method', fieldId: 'form-control-radio', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'form.control.date', label: 'Product launch date', fieldId: 'form-control-date', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'form.control.file-upload', label: 'Product image upload', fieldId: 'form-control-file-upload', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.control.key-value', label: 'Product attributes', fieldId: 'form-control-key-value', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.control.builder', label: 'Builder content', fieldId: 'form-control-builder', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.control.checkbox-list', label: 'Product features', fieldId: 'form-control-checkbox-list', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.control.code-editor', label: 'Contact script', fieldId: 'form-control-code-editor', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.control.checkbox', label: 'Marketing consent', fieldId: 'form-control-checkbox', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.control.markdown-editor', label: 'Contact notes', fieldId: 'form-control-markdown-editor', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.control.rich-editor', label: 'Contact summary', fieldId: 'form-control-rich-editor', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'form.control.one-time-code', label: 'Verification code', fieldId: 'form-control-one-time-code', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'form.control.modal-table-select', label: 'Inventory item', fieldId: 'form-control-modal-table-select', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'form.control.slider', label: 'Product rating slider', fieldId: 'form-control-slider', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'form.control.tags-input', label: 'Product tags', fieldId: 'form-control-tags-input', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'form.control.color-picker', label: 'Product color picker', fieldId: 'form-control-color-picker', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'form.layout.repeater', label: 'Additional contacts repeater', fieldId: 'form-layout-repeater', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'form.layout.tabs', label: 'Product tabs', fieldId: 'form-layout-tabs', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'form.layout.text', label: 'Schema text', fieldId: 'form-layout-text', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'form.layout.unordered-list', label: 'Product unordered list', fieldId: 'form-layout-unordered-list', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'form.layout.wizard', label: 'Product wizard steps', fieldId: 'form-layout-wizard', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.control.text', label: 'Product price text input', fieldId: 'form-control-text', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'form.field', label: 'Contact phone field wrapper', fieldId: 'form-field', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.layout.actions', label: 'Form actions', fieldId: 'form-layout-actions', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.layout.callout', label: 'Form callout', fieldId: 'form-layout-callout', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.layout.empty-state', label: 'Form empty state', fieldId: 'form-layout-empty-state', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.layout.fieldset', label: 'Form fieldset', fieldId: 'form-layout-fieldset', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.layout.form', label: 'Form schema', fieldId: 'form-layout-form', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'form.layout.fused-group', label: 'Form fused group', fieldId: 'form-layout-fused-group', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'form.layout.grid', label: 'Form grid', fieldId: 'form-layout-grid', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'form.section', label: 'Form section text', fieldId: 'form-section', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'form.control.textarea', label: 'Order status note', fieldId: 'form-control-textarea', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'form.control.toggle-buttons', label: 'Status presentation buttons', fieldId: 'form-control-toggle-buttons', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'form.control.toggle', label: 'Product availability', fieldId: 'form-control-toggle', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'form.field.help', label: 'Form field help', fieldId: 'form-field-help', scopes: [{ scope: 'global', label: 'Global' }] },
    { targetId: 'form.validation.error', label: 'Form validation error', fieldId: 'form-validation-error', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'table.header', label: 'Table header', fieldId: 'table-header', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'table.header-cell', label: 'Table header cell', fieldId: 'table-header-cell', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'table.cell.text', label: 'Table text cell', fieldId: 'table-cell-text', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'table.cell.image', label: 'Table image overflow text', fieldId: 'table-cell-image', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'navigation.sidebar-badge', label: 'Sidebar navigation badge', fieldId: 'navigation-sidebar-badge', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'navigation.sidebar-label', label: 'Sidebar navigation label', fieldId: 'navigation-sidebar-label', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'navigation.sidebar.group-label', label: 'Sidebar group label', fieldId: 'navigation-sidebar-group-label', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'navigation.global-search', label: 'Global search', fieldId: 'navigation-global-search', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'navigation.global-search.result-heading', label: 'Global search result heading', fieldId: 'navigation-global-search-result-heading', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'navigation.global-search.result-details', label: 'Global search result details', fieldId: 'navigation-global-search-result-details', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'navigation.global-search.result-detail-label', label: 'Global search result detail label', fieldId: 'navigation-global-search-result-detail-label', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'navigation.global-search.result-detail-value', label: 'Global search result detail value', fieldId: 'navigation-global-search-result-detail-value', scopes: [{ scope: 'global', label: 'Global' }] },
     { targetId: 'navigation.login', label: 'Login text', fieldId: 'navigation-login', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'navigation.profile-menu', label: 'Profile menu text', fieldId: 'navigation-profile-menu', scopes: [{ scope: 'global', label: 'Global' }] },
      { targetId: 'navigation.topbar.navigation-text', label: 'Topbar navigation text', fieldId: 'navigation-topbar-navigation-text', scopes: [{ scope: 'global', label: 'Global' }] },
  ]
  const productNameRows = computed(() => productNameScopes.map((row) => {
    const request = { ...productNameTarget, mode: state.activeMode.value, ...(row.scope !== 'global' ? { componentId: productNameContext.componentId } : {}), ...(row.scope === 'variant' || row.scope === 'state' ? { variantId: productNameContext.variantId } : {}), ...(row.scope === 'state' ? { stateId: productNameContext.stateId } : {}) }
    const resolution = state.theme.resolve(request)
    return { ...row, request, value: resolution.status === 'resolved' && typeof resolution.value === 'string' ? resolution.value : '', source: resolution.status === 'resolved' ? resolution.source : 'unresolved', explicit: state.theme.theme.overrides.some((candidate) => sameOverrideKey(candidate, row.scope)) }
  }))
  const productNameTextRows: ComputedRef<ReadonlyArray<SemanticComponentRow>> = computed((): ReadonlyArray<SemanticComponentRow> => semanticTextTargetDefinitions.flatMap((definition: (typeof semanticTextTargetDefinitions)[number]): ReadonlyArray<SemanticComponentRow> => {
    const entry: RegistryEntry | undefined = state.inspectorRegistry.entries.find((candidate: RegistryEntry): boolean => candidate.id === definition.targetId)
    const control: RegistryControl | undefined = entry?.controls.find((candidate: RegistryControl): boolean => candidate.id === 'color')
    if (!control) return []
    return definition.scopes.map((row: { scope: ThemeScope; label: string }): SemanticComponentRow => {
      const request: ResolveRequest = { targetId: definition.targetId, controlId: control.id, mode: state.activeMode.value, ...(row.scope !== 'global' && definition.context ? { componentId: definition.context.componentId } : {}), ...(row.scope === 'variant' && definition.context?.variantId ? { variantId: definition.context.variantId } : {}), ...(row.scope === 'state' && definition.context?.variantId ? { variantId: definition.context.variantId } : {}), ...(row.scope === 'state' && definition.context?.stateId ? { stateId: definition.context.stateId } : {}) }
      const resolution: ReturnType<typeof state.theme.resolve> = state.theme.resolve(request)
      return { ...row, targetLabel: definition.label, fieldId: definition.fieldId, request, value: resolution.status === 'resolved' && typeof resolution.value === 'string' ? resolution.value : '', source: resolution.status === 'resolved' ? resolution.source : 'unresolved', explicit: state.theme.theme.overrides.some((candidate: ThemeOverride): boolean => sameTextOverrideKey(candidate, row.scope, request)) }
    })
  }))
  function setCustomCssDraft(value: string): void {
    state.customCssDraft.value = value
    const validation: CustomCssValidationResult = state.theme.setCustomCss(value)
    state.customCssError.value = validation.valid ? undefined : validation.error
  }
  function resetCustomCss(): void {
    state.customCssDraft.value = ''
    state.customCssError.value = undefined
    state.theme.resetCustomCss()
  }
  function applyBrandingChange(change: BrandingSettingChange): void { state.theme.setBrandingSetting(change.setting, change.value) }
  function setBrandTypography(event: Event): void { const value = (event.target as HTMLSelectElement).value; if (value === 'System') state.theme.setBrandingSetting('brandTypography', { kind: 'system', name: 'System', family: 'ui-sans-serif, system-ui, sans-serif' }); else if (value === 'Inter' || value === 'Roboto') state.theme.setBrandingSetting('brandTypography', { kind: 'curated', name: value, family: value, provider: 'google-fonts' }) }
  function setCustomBrandTypography(event: Event): void { const value = (event.target as HTMLInputElement).value.trim(); state.theme.setBrandingSetting('brandTypography', { kind: 'custom', name: value, family: value }) }
  function setIconPack(pack: IconPackName): void { state.theme.setIconPack(pack) }
  function setIconOverride(key: ResourceIconKey, value: string): void { value ? state.theme.setSemanticResourceIcon(key, value) : state.theme.resetSemanticResourceIcon(key) }
  function setProductNameValue(row: SemanticComponentRow, event: Event): void { const value = (event.target as HTMLInputElement).value; if (isColorFieldValueValid(value, 'hex6')) state.theme.setOverride({ ...productNameTarget, scope: row.scope, value, mode: state.activeMode.value, ...(row.scope !== 'global' ? { componentId: productNameContext.componentId } : {}), ...(row.scope === 'variant' || row.scope === 'state' ? { variantId: productNameContext.variantId } : {}), ...(row.scope === 'state' ? { stateId: productNameContext.stateId } : {}) }) }
  function setProductNameTextValue(row: SemanticComponentRow, event: Event): void { const value: string = (event.target as HTMLInputElement).value; if (isColorFieldValueValid(value, 'hex6')) state.theme.setOverride({ ...row.request, scope: row.scope, value, mode: state.activeMode.value }) }
  function resetProductNameValue(row: SemanticComponentRow): void { state.theme.resetOverride(row.request) }
  function resetProductNameTextValue(row: SemanticComponentRow): void { state.theme.resetOverride(row.request) }
  function rawPropertyValue(property: RawVisualProperty, mode: ThemeMode = state.activeMode.value): string { const override = state.theme.theme.rawOverrides.find((item) => item.selector === state.rawSelector.value); return (mode === 'dark' ? override?.darkProperties?.[property] ?? override?.properties[property] : override?.properties[property]) ?? '' }
  function setRawProperty(change: RawPropertyChange): void { if (state.rawSelector.value && validateRawSelector(state.rawSelector.value).valid) state.theme.setRawOverride(state.rawSelector.value, change.property, change.value.trim(), state.activeMode.value) }
  function setRawProperties(changes: ReadonlyArray<RawPropertyChange>): void { if (state.rawSelector.value && validateRawSelector(state.rawSelector.value).valid) state.theme.setRawOverrides(state.rawSelector.value, changes.map((change) => ({ ...change, value: change.value.trim() })), state.activeMode.value) }
  function resetRawProperties(properties: ReadonlyArray<import('@/models/raw-overrides.model').RawVisualProperty>): void { if (state.rawSelector.value) state.theme.resetRawProperties(state.rawSelector.value, properties, state.activeMode.value) }
  function resetRawProperty(change: RawPropertyReset): void { if (state.rawSelector.value) state.theme.resetRawProperty(state.rawSelector.value, change.property, state.activeMode.value) }
  function resetRawOverride(): void { if (state.rawSelector.value) state.theme.resetRawOverride(state.rawSelector.value, state.activeMode.value) }
  function chooseRawTarget(selector: string): void {
    if (!validateRawSelector(selector).valid) return
    state.rawSelectorError.value = undefined; state.rawSelector.value = selector
    const iframe = state.iframe.value
    if (iframe) iframe.contentWindow?.postMessage({ type: 'ftb:inspector:scope', protocolVersion: 1, selector }, new URL(iframe.src, window.location.href).origin)
  }
  function chooseChartInspectorTarget(choice: ChartInspectorTargetChoice): void {
    const targets: readonly ChartInspectorTarget[] | undefined = state.inspectorEvidence.value?.chartTargets
    if (!targets?.length) return
    const target: ChartInspectorTarget | null = resolveChartInspectorTargetChoice(targets, choice)
    if (!target) return
    state.selectedEditorSection.value = 'components'
    const seriesIndex: number | undefined = parseChartSeriesInspectorIndex(target.id)
    const group: ChartInspectorTargetGroup = chartInspectorTargetGroup(target.id)
    void nextTick((): void => {
      const candidates: HTMLElement[] = [...document.querySelectorAll<HTMLElement>('[data-chart-inspector-target-control]')]
      const match: HTMLElement | undefined = group === 'series'
        ? candidates.find((candidate: HTMLElement): boolean => candidate.dataset.chartInspectorTargetControl === `chart.series.${seriesIndex}` && candidate.dataset.chartTargetChartKey === target.chartKey)
        : candidates.find((candidate: HTMLElement): boolean => (candidate.dataset.chartInspectorTargetControl ?? '').split(/\s+/).includes(target.id))
      if (!match) return
      match.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
      match.focus?.({ preventScroll: true })
    })
  }
  function setRawSelector(change: RawSelectorChange): void { const next = (change.event.target as HTMLInputElement).value.trim(); const validation = validateRawSelector(next); state.rawSelectorError.value = validation.valid ? undefined : validation.error; if (validation.valid) state.rawSelector.value = next }
  function setRawInspectorState(mode: InspectorVisualState): void { const next = selectorForInspectorState(state.rawSelector.value, mode); if (next && validateRawSelector(next).valid) { state.rawSelectorError.value = undefined; state.rawSelector.value = next } }
  function toggleUniqueElementId(enabled: boolean): void {
    const evidence: InspectorTargetEvidence | null = state.inspectorEvidence.value
    if (!evidence?.targetSelector || evidence.matchIndex === undefined) return
    state.uniqueElementIdError.value = undefined
    if (enabled) state.rawSelector.value = `#${state.theme.enableUniqueElementId(evidence.targetSelector, evidence.matchIndex)}`
    else { state.theme.disableUniqueElementId(evidence.targetSelector, evidence.matchIndex); state.rawSelector.value = evidence.targetSelector }
  }
  function setUniqueElementId(event: Event): void {
    const evidence: InspectorTargetEvidence | null = state.inspectorEvidence.value
    if (!evidence?.targetSelector || evidence.matchIndex === undefined) return
    const id: string = (event.target as HTMLInputElement).value.trim()
    const validationError: string | null = validateUniqueElementId(id)
    if (validationError) { state.uniqueElementIdError.value = validationError; return }
    const error: string | null = state.theme.renameUniqueElementId(evidence.targetSelector, evidence.matchIndex, id)
    state.uniqueElementIdError.value = error ?? undefined
    if (!error) state.rawSelector.value = `#${id}`
  }
  function sameOverrideKey(override: ThemeOverride, scope: ThemeScope, target: { targetId: string; controlId: string } = productNameTarget): boolean { return override.targetId === target.targetId && override.controlId === target.controlId && override.scope === scope && (scope === 'global' || override.componentId === productNameContext.componentId) && (scope === 'global' || scope === 'component' || override.variantId === productNameContext.variantId) && (scope !== 'state' || override.stateId === productNameContext.stateId) }
  function sameTextOverrideKey(override: ThemeOverride, scope: ThemeScope, request: ResolveRequest): boolean { return override.targetId === request.targetId && override.controlId === request.controlId && override.scope === scope && (scope === 'global' || override.componentId === request.componentId) && (scope === 'global' || scope === 'component' || override.variantId === request.variantId) && (scope !== 'state' || override.stateId === request.stateId) && (!override.mode || override.mode === state.activeMode.value) }
  return { chooseRawTarget, chooseChartInspectorTarget, setCustomCssDraft, resetCustomCss, iconOptions, iconPreviews, productNameRows, productNameTextRows, applyBrandingChange, setBrandTypography, setCustomBrandTypography, setIconPack, setIconOverride, setProductNameValue, setProductNameTextValue, resetProductNameValue, resetProductNameTextValue, rawPropertyValue, setRawProperty, setRawProperties, resetRawProperty, resetRawProperties, resetRawOverride, setRawSelector, setRawInspectorState, toggleUniqueElementId, setUniqueElementId, iconPackNames: ICON_PACK_NAMES, resourceIconKeys: RESOURCE_ICON_KEYS }
}
