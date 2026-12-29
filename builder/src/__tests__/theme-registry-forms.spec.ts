import { describe, expect, it } from 'vitest'

import { createThemeRegistry } from '@/registry/theme-registry'
import type { RegistryControl, RegistryEntry } from '@/models/theme-registry.model'

describe('theme registry forms', (): void => {
  it('registers shared forms and schemas surfaces with Filament 5 compatibility', (): void => {
    const forms: RegistryEntry[] = createThemeRegistry().entries.filter((entry: RegistryEntry): boolean => entry.id.startsWith('form.'))
    expect(forms.map((entry: RegistryEntry): string => entry.id)).toEqual([
      'form.contact-phone-placeholder', 'form.control.builder', 'form.control.checkbox', 'form.control.checkbox-list', 'form.control.code-editor', 'form.control.color-picker',
      'form.control.date', 'form.control.file-upload', 'form.control.key-value', 'form.control.markdown-editor', 'form.control.modal-table-select',
      'form.control.one-time-code', 'form.control.radio', 'form.control.rich-editor', 'form.control.select', 'form.control.slider',
      'form.control.tags-input', 'form.control.text', 'form.control.textarea', 'form.control.toggle', 'form.control.toggle-buttons',
      'form.field', 'form.field.help', 'form.layout.actions', 'form.layout.callout', 'form.layout.empty-state', 'form.layout.fieldset', 'form.layout.flex', 'form.layout.form',
      'form.layout.fused-group', 'form.layout.grid', 'form.layout.icon', 'form.layout.image', 'form.layout.repeater', 'form.layout.tabs',
      'form.layout.text', 'form.layout.unordered-list', 'form.layout.wizard', 'form.product-name', 'form.product-name-label', 'form.product-reference', 'form.section', 'form.validation.error',
    ])
    expect(forms.every((entry: RegistryEntry): boolean => entry.family === 'form' && entry.filamentCompatibility === '5.x')).toBe(true)
  })

  it('preserves every named form and schema selector contract', (): void => {
    const forms: RegistryEntry[] = createThemeRegistry().entries.filter((entry: RegistryEntry): boolean => entry.id.startsWith('form.'))
    const selectors: Record<string, string[]> = {
      'form.section': ['.fi-section-header-heading', '.fi-section-header-description', '.fi-section'], 'form.layout.wizard': ['.fi-sc-wizard-header-step-label', '.fi-sc-wizard-header-step-description'],
      'form.layout.tabs': ['.fi-tabs-item-label', '.fi-tabs'], 'form.control.select': ['.fi-fo-select', '.fi-select-input'],
      'form.control.date': ['.fi-fo-date-time-picker'], 'form.control.file-upload': ['.fi-fo-file-upload'], 'form.control.key-value': ['.fi-fo-key-value'], 'form.control.radio': ['.fi-fo-radio', '.fi-radio-input'], 'form.control.toggle-buttons': ['.fi-fo-toggle-buttons', '.fi-fo-toggle-buttons-input'],
      'form.control.checkbox': ['.fi-checkbox-input + .fi-fo-field-label-content'], 'form.control.checkbox-list': ['.fi-fo-checkbox-list'],
      'form.control.code-editor': ['.fi-fo-code-editor'], 'form.control.color-picker': ['.fi-fo-color-picker .fi-input'],
      'form.control.builder': ['.fi-fo-builder'],
      'form.control.markdown-editor': ['.fi-fo-markdown-editor'], 'form.control.modal-table-select': ['.fi-fo-modal-table-select'],
      'form.control.one-time-code': ['.fi-one-time-code-input-ctn'], 'form.control.rich-editor': ['.fi-fo-rich-editor'],
      'form.control.slider': ['.fi-fo-slider'], 'form.control.tags-input': ['.fi-fo-tags-input'], 'form.control.text': ['.fi-fo-text-input', '.fi-fo-text-input .fi-input'], 'form.control.textarea': ['.fi-fo-textarea'], 'form.control.toggle': ['.fi-fo-toggle', '.fi-toggle'], 'form.layout.fieldset': ['.fi-fieldset', '.fi-ftb-product-fieldset'],
      'form.layout.actions': ['.fi-sc-actions'], 'form.layout.callout': ['.fi-callout', '.fi-sc-callout'],
      'form.layout.empty-state': ['.fi-empty-state', '.fi-sc-empty-state'], 'form.layout.flex': ['.fi-sc-flex'], 'form.layout.fused-group': ['.fi-sc-fused-group', '.fi-ftb-product-fused-group'],
      'form.layout.form': ['.fi-sc.fi-grid', '.fi-ftb-product-schema-form'], 'form.layout.grid': ['div > .fi-grid.fi-sc', '.fi-ftb-product-grid', '.fi-grid'], 'form.layout.icon': ['.fi-sc-icon'],
      'form.layout.image': ['.fi-sc-image'], 'form.layout.repeater': ['.fi-fo-repeater'], 'form.layout.text': ['.fi-sc-text:not(.fi-fo-field-content-col .fi-sc-text)'],
      'form.layout.unordered-list': ['.fi-sc-unordered-list > li > .fi-sc-text'],
    }
    for (const [id, expected] of Object.entries(selectors)) expect(forms.find((entry: RegistryEntry): boolean => entry.id === id)?.selectors).toEqual(expected)
     expect(forms.filter((entry: RegistryEntry): boolean => !['form.product-name', 'form.product-name-label', 'form.product-reference', 'form.contact-phone-placeholder', 'form.control.builder', 'form.control.checkbox', 'form.control.checkbox-list', 'form.control.code-editor', 'form.control.color-picker', 'form.control.date', 'form.control.file-upload', 'form.control.key-value', 'form.control.markdown-editor', 'form.control.modal-table-select', 'form.control.one-time-code', 'form.control.radio', 'form.control.rich-editor', 'form.control.select', 'form.control.slider', 'form.control.tags-input', 'form.control.text', 'form.control.textarea', 'form.control.toggle', 'form.control.toggle-buttons', 'form.field', 'form.field.help', 'form.layout.actions', 'form.layout.callout', 'form.layout.empty-state', 'form.layout.fieldset', 'form.layout.flex', 'form.layout.form', 'form.layout.fused-group', 'form.layout.grid', 'form.layout.repeater', 'form.layout.tabs', 'form.layout.text', 'form.layout.unordered-list', 'form.layout.wizard', 'form.section', 'form.validation.error'].includes(entry.id)).every((entry: RegistryEntry): boolean => entry.controls.length === 0)).toBe(true)
     expect(forms.filter((entry: RegistryEntry): boolean => !['form.product-name', 'form.product-name-label', 'form.product-reference', 'form.contact-phone-placeholder', 'form.control.builder', 'form.control.checkbox', 'form.control.checkbox-list', 'form.control.code-editor', 'form.control.color-picker', 'form.control.date', 'form.control.file-upload', 'form.control.key-value', 'form.control.markdown-editor', 'form.control.modal-table-select', 'form.control.one-time-code', 'form.control.radio', 'form.control.rich-editor', 'form.control.select', 'form.control.slider', 'form.control.tags-input', 'form.control.text', 'form.control.textarea', 'form.control.toggle', 'form.control.toggle-buttons', 'form.field', 'form.field.help', 'form.layout.actions', 'form.layout.callout', 'form.layout.empty-state', 'form.layout.fieldset', 'form.layout.flex', 'form.layout.form', 'form.layout.fused-group', 'form.layout.grid', 'form.layout.icon', 'form.layout.image', 'form.layout.repeater', 'form.layout.tabs', 'form.layout.text', 'form.layout.unordered-list', 'form.layout.wizard', 'form.section', 'form.validation.error'].includes(entry.id)).every((entry: RegistryEntry): boolean => entry.variants.length === 0 && entry.states.length === 0)).toBe(true)
  })

  it('registers action, modal, and notification component variants and states', (): void => {
    const entries: readonly RegistryEntry[] = createThemeRegistry().entries
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'action.button')).toMatchObject({ family: 'action', selectors: ['.fi-btn', '.fi-dropdown-list-item'], variants: ['primary', 'danger', 'success', 'warning', 'info', 'gray', 'outline', 'icon-only'], states: ['default', 'disabled', 'loading'] })
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'action.group')).toMatchObject({ family: 'action', selectors: ['.fi-ac'], variants: ['grouped'], states: ['default'] })
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'modal.window')).toMatchObject({ family: 'modal', selectors: ['.fi-modal-window'], variants: ['small', 'medium', 'large', 'extra-large', 'slide-over'], states: ['open'] })
    for (const id of ['modal.heading', 'modal.content', 'modal.footer']) expect(entries.find((entry) => entry.id === id)).toMatchObject({ family: 'modal', states: ['open'] })
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'notification.container')).toMatchObject({ family: 'notification', selectors: ['.fi-no'], variants: ['top-start', 'top-center', 'top-end', 'bottom-start', 'bottom-center', 'bottom-end'], states: ['visible'] })
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'notification.item')).toMatchObject({ family: 'notification', selectors: ['.fi-no-notification', '.fi-no-notification .fi-no-notification-text'], variants: ['success', 'danger', 'warning', 'info'], states: ['persistent', 'transient'] })
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'modal.content')?.controls).toEqual([expect.objectContaining({ id: 'color', valueType: 'color' })])
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'modal.heading')?.controls).toEqual([expect.objectContaining({ id: 'color', valueType: 'color' })])
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'notification.item')?.controls).toEqual([expect.objectContaining({ id: 'color', valueType: 'color' })])
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'notification.success.item')?.controls).toEqual([expect.objectContaining({ id: 'color', valueType: 'color' })])
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'dashboard.stats')?.controls).toEqual([expect.objectContaining({ id: 'color', valueType: 'color' })])
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'dashboard.chart')?.controls.map((control: RegistryControl): string => control.id)).toEqual(['background', 'border-color', 'grid-color', 'color', 'tooltip-background', 'tooltip-color', 'tooltip-border-color', 'border-width', 'line-tension', 'point-radius', 'point-style', 'bar-border-radius', 'legend-box-width', 'legend-border-radius', 'tooltip-corner-radius', 'tooltip-border-width'])
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'dashboard.chart')?.controls.find((control: RegistryControl): boolean => control.id === 'color')).toMatchObject({ id: 'color', valueType: 'color' })
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'infolist.entry.text')?.controls).toEqual([expect.objectContaining({ id: 'color', valueType: 'color' })])
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'form.product-reference')?.controls).toEqual([expect.objectContaining({ id: 'color', valueType: 'color' })])
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'form.contact-phone-placeholder')?.controls).toEqual([expect.objectContaining({ id: 'color', valueType: 'color' })])
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'form.field.help')?.controls).toEqual([expect.objectContaining({ id: 'color', valueType: 'color' })])
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'form.validation.error')?.controls).toEqual([expect.objectContaining({ id: 'color', valueType: 'color' })])
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'navigation.sidebar-label')?.controls).toEqual([expect.objectContaining({ id: 'color', valueType: 'color' })])
  })

  it('registers only the Product name input as an editable production form target', (): void => {
    const entries: readonly RegistryEntry[] = createThemeRegistry().entries
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'form.product-name')).toMatchObject({ family: 'form', selectors: ['.fi-fo-text-input .fi-input'], requiredTargetId: 'form.product_name', variants: ['default'], states: ['focus'] })
    expect(entries.find((entry: RegistryEntry): boolean => entry.id === 'form.product-name')?.controls.map((control: RegistryControl): string => control.id)).toEqual(['background', 'color'])
      expect(entries.filter((entry: RegistryEntry): boolean => entry.controls.length > 0).map((entry: RegistryEntry): string => entry.id)).toEqual(['account.widget', 'action.button', 'button.primary', 'button.secondary', 'dashboard.chart', 'dashboard.stats', 'dashboard.stats.sparkline', 'dashboard.stats.stat', 'dashboard.table', 'filament-info.widget', 'form.contact-phone-placeholder', 'form.control.builder', 'form.control.checkbox', 'form.control.checkbox-list', 'form.control.code-editor', 'form.control.color-picker', 'form.control.date', 'form.control.file-upload', 'form.control.key-value', 'form.control.markdown-editor', 'form.control.modal-table-select', 'form.control.one-time-code', 'form.control.radio', 'form.control.rich-editor', 'form.control.select', 'form.control.slider', 'form.control.tags-input', 'form.control.text', 'form.control.textarea', 'form.control.toggle', 'form.control.toggle-buttons', 'form.field', 'form.field.help', 'form.layout.actions', 'form.layout.callout', 'form.layout.empty-state', 'form.layout.fieldset', 'form.layout.flex', 'form.layout.form', 'form.layout.fused-group', 'form.layout.grid', 'form.layout.repeater', 'form.layout.tabs', 'form.layout.text', 'form.layout.unordered-list', 'form.layout.wizard', 'form.product-name', 'form.product-name-label', 'form.product-reference', 'form.section', 'form.validation.error', 'global.primary', 'infolist.entry.code', 'infolist.entry.key-value', 'infolist.entry.repeatable', 'infolist.entry.text', 'infolist.layout.flex', 'modal.content', 'modal.footer', 'modal.heading', 'navigation.global-search', 'navigation.global-search.result-detail-label', 'navigation.global-search.result-detail-value', 'navigation.global-search.result-details', 'navigation.global-search.result-heading', 'navigation.login', 'navigation.profile-menu', 'navigation.sidebar-badge', 'navigation.sidebar-label', 'navigation.sidebar.group-label', 'navigation.topbar.navigation-text', 'notification.item', 'notification.success.item', 'support.badge', 'support.breadcrumbs', 'support.input', 'support.link', 'support.pagination', 'support.tooltip', 'table.cell.image', 'table.cell.text', 'table.header', 'table.header-cell', 'widget.custom'])
  })

  it('registers the Product name foreground text control with verified input selectors', (): void => {
    const entry: RegistryEntry | undefined = createThemeRegistry().entries.find((candidate: RegistryEntry): boolean => candidate.id === 'form.product-name')

    expect(entry?.controls).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'color', valueType: 'color' }),
    ]))
    expect(entry?.selectors).toEqual(['.fi-fo-text-input .fi-input'])
  })

  it('registers the Product name field label as an isolated foreground text target', (): void => {
    const entry: RegistryEntry | undefined = createThemeRegistry().entries.find((candidate: RegistryEntry): boolean => candidate.id === 'form.product-name-label')

    expect(entry).toMatchObject({
      family: 'form',
      selectors: ['.fi-fo-field-label[for="form.product_name"]'],
      requiredTargetId: 'form.product_name',
      controls: [{ id: 'color', valueType: 'color' }],
    })
  })

  it.each([
    ['form.contact-phone-placeholder', ['.fi-ftb-contact-phone::placeholder']],
    ['form.field.help', ['.fi-fo-field-content-col .fi-sc-text', '.fi-ftb-contact-phone-help']],
    ['form.validation.error', ['.fi-fo-field-wrp-error-message']],
    ['navigation.sidebar-label', ['.fi-sidebar-item-label']],
  ])('registers the verified form feedback/navigation target %s without duplicate controls', (targetId: string, selectors: string[]): void => {
    const entry: RegistryEntry | undefined = createThemeRegistry().entries.find((candidate: RegistryEntry): boolean => candidate.id === targetId)

    expect(entry).toMatchObject({ selectors, controls: [{ id: 'color', valueType: 'color' }] })
    expect(entry?.controls).toHaveLength(1)
  })

  it.each([
    ['infolist.entry.key-value', ['.fi-in-key-value th', '.fi-in-key-value td']],
    ['infolist.entry.repeatable', ['.fi-in-repeatable .fi-in-text', '.fi-in-table-repeatable .fi-in-text']],
  ])('registers the verified infolist text control %s', (targetId: string, selectors: string[]): void => {
    const entry: RegistryEntry | undefined = createThemeRegistry().entries.find((candidate: RegistryEntry): boolean => candidate.id === targetId)

    expect(entry).toMatchObject({ selectors, controls: [{ id: 'color', valueType: 'color' }] })
  })

  it.each([
    ['form.control.select', ['.fi-fo-select', '.fi-select-input']],
    ['form.control.textarea', ['.fi-fo-textarea']],
    ['form.control.toggle-buttons', ['.fi-fo-toggle-buttons', '.fi-fo-toggle-buttons-input']],
    ['navigation.global-search', ['.fi-global-search-field .fi-input']],
    ['form.control.radio', ['.fi-fo-radio', '.fi-radio-input']],
    ['form.control.toggle', ['.fi-fo-toggle', '.fi-toggle']],
    ['form.control.date', ['.fi-fo-date-time-picker']],
    ['form.control.file-upload', ['.fi-fo-file-upload']],
    ['form.control.key-value', ['.fi-fo-key-value']],
    ['form.control.text', ['.fi-fo-text-input', '.fi-fo-text-input .fi-input']],
    ['form.field', ['.fi-fo-field']],
    ['form.layout.actions', ['.fi-sc-actions']],
    ['form.layout.callout', ['.fi-callout', '.fi-sc-callout']],
    ['form.layout.empty-state', ['.fi-empty-state', '.fi-sc-empty-state']],
     ['form.layout.fieldset', ['.fi-fieldset', '.fi-ftb-product-fieldset']],
     ['form.control.color-picker', ['.fi-fo-color-picker .fi-input']],
     ['form.layout.unordered-list', ['.fi-sc-unordered-list > li > .fi-sc-text']],
     ['form.layout.wizard', ['.fi-sc-wizard-header-step-label', '.fi-sc-wizard-header-step-description']],
      ['form.section', ['.fi-section-header-heading', '.fi-section-header-description', '.fi-section']],
  ])('requires a distinct verified text-bearing selector for shared form control %s', (targetId: string, selectors: string[]): void => {
    const entry: RegistryEntry | undefined = createThemeRegistry().entries.find((candidate: RegistryEntry): boolean => candidate.id === targetId)

    expect(entry).toMatchObject({ selectors, controls: [{ id: 'color', valueType: 'color' }] })
    expect(entry?.controls).toHaveLength(1)
  })

  it('registers the verified shared action button foreground control', (): void => {
    const entry: RegistryEntry | undefined = createThemeRegistry().entries.find((candidate: RegistryEntry): boolean => candidate.id === 'action.button')

    expect(entry).toMatchObject({ selectors: ['.fi-btn', '.fi-dropdown-list-item'], controls: [{ id: 'color', valueType: 'color' }] })
  })

  it.each(['button.primary', 'button.secondary'])('registers a foreground control for the verified %s variant target', (targetId: string): void => {
    const entry: RegistryEntry | undefined = createThemeRegistry().entries.find((candidate: RegistryEntry): boolean => candidate.id === targetId)

    expect(entry?.controls).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'color', valueType: 'color' })]))
  })

  it.each([
    ['table.header', ['.fi-ta-header']],
    ['table.cell.text', ['.fi-ta-text']],
    ['navigation.sidebar-badge', ['.fi-sidebar-item-badge-ctn']],
  ])('registers a verified text control for %s', (targetId: string, selectors: string[]): void => {
    const entry: RegistryEntry | undefined = createThemeRegistry().entries.find((candidate: RegistryEntry): boolean => candidate.id === targetId)

    expect(entry).toMatchObject({ selectors, controls: [{ id: 'color', valueType: 'color' }] })
  })
})
