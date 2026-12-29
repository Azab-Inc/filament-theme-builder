import { describe, expect, it } from 'vitest'

import { createDefaultCurrentThemeState, createDefaultThemeState } from '@/utils/foundation-defaults'
import { exportVanillaCss } from '@/utils/vanilla-css-export'

describe('vanilla CSS semantic overrides', () => {
  it('serializes every supported semantic override in stable order', () => {
    const theme = createDefaultThemeState()
    theme.overrides = [
      {
        targetId: 'form.product-name',
        controlId: 'background',
        scope: 'state',
        componentId: 'form',
        variantId: 'default',
        stateId: 'focus',
        value: '#111827',
      },
      {
        targetId: 'button.secondary',
        controlId: 'background',
        scope: 'global',
        value: '#dc2626',
      },
      {
        targetId: 'button.primary',
        controlId: 'background',
        scope: 'global',
        value: '#0f766e',
      },
      {
        targetId: 'global.primary',
        controlId: 'primary',
        scope: 'global',
        value: '#7c3aed',
      },
    ]

    const { css } = exportVanillaCss(theme)

    expect(css).toContain('.fi-btn { background-color: #0f766e !important; }')
    expect(css).toContain('.fi-btn { background-color: #dc2626 !important; }')
    expect(css).toContain('[id="form.product_name"]:focus { background-color: #111827 !important; }')
    expect(css).toContain('.fi-color-primary { color: #7c3aed !important; }')
    expect(css.indexOf('.fi-btn { background-color: #0f766e')).toBeLessThan(css.indexOf('.fi-btn { background-color: #dc2626'))
    expect(css.indexOf('.fi-btn { background-color: #dc2626')).toBeLessThan(css.indexOf('[id="form.product_name"]:focus'))
    expect(css.indexOf('[id="form.product_name"]:focus')).toBeLessThan(css.indexOf('.fi-color-primary { color: #7c3aed'))
  })

  it('preserves global, component, and variant selector specificity', () => {
    const theme = createDefaultCurrentThemeState()
    theme.overrides = [
      { targetId: 'button.primary', controlId: 'background', scope: 'global', value: '#111111' },
      { targetId: 'button.primary', controlId: 'background', scope: 'component', componentId: 'button', value: '#222222' },
      { targetId: 'button.primary', controlId: 'background', scope: 'variant', componentId: 'button', variantId: 'primary', value: '#333333' },
    ]

    const { css } = exportVanillaCss(theme)

    expect(css).toContain('.fi-btn { background-color: #111111 !important; }')
    expect(css).toContain('.fi-btn { background-color: #222222 !important; }')
    expect(css).toContain('.fi-btn.fi-color-primary:not(.fi-outlined) { background-color: #333333 !important; }')
  })

  it.each([
    ['form.product-name-label', '.fi-fo-field-label[for="form.product_name"]'],
    ['modal.content', '.fi-modal-content'],
    ['modal.heading', '.fi-modal-heading'],
    ['notification.item', '.fi-no-notification .fi-no-notification-text'],
    ['notification.success.item', '.fi-no-notification.fi-status-success .fi-no-notification-text'],
    ['dashboard.chart', '.fi-wi-chart-text-color'],
    ['form.contact-phone-placeholder', '.fi-ftb-contact-phone::placeholder'],
    ['form.control.date', '.fi-fo-date-time-picker'],
    ['form.control.file-upload', '.fi-fo-file-upload'],
    ['form.control.key-value', '.fi-fo-key-value'],
    ['form.control.checkbox-list', '.fi-fo-checkbox-list-option-label, .fi-fo-checkbox-list-option-description'],
    ['form.control.code-editor', '.fi-fo-code-editor .cm-content'],
    ['form.control.markdown-editor', '.fi-fo-markdown-editor .CodeMirror-code'],
    ['form.control.rich-editor', '.fi-fo-rich-editor-content'],
    ['form.control.one-time-code', '.fi-one-time-code-input-digit'],
    ['form.control.modal-table-select', '.fi-fo-modal-table-select-placeholder'],
    ['form.control.slider', '.fi-fo-slider .noUi-value, .fi-fo-slider .noUi-tooltip'],
     ['form.control.tags-input', '.fi-fo-tags-input .fi-badge-label'],
     ['form.control.color-picker', '.fi-fo-color-picker .fi-input'],
     ['form.layout.repeater', '.fi-fo-repeater-item-header-label'],
      ['form.layout.tabs', '.fi-tabs-item-label'],
     ['form.layout.unordered-list', '.fi-sc-unordered-list > li > .fi-sc-text'],
     ['form.layout.wizard', '.fi-sc-wizard-header-step-label, .fi-sc-wizard-header-step-description'],
     ['form.section', '.fi-section-header-heading, .fi-section-header-description'],
    ['form.control.text', '.fi-fo-text-input .fi-input'],
    ['form.field', '.fi-fo-field'],
    ['form.layout.actions', '.fi-sc-actions'],
    ['form.layout.callout', '.fi-callout'],
    ['form.control.select', '.fi-fo-select.fi-fo-select-native .fi-select-input'],
    ['form.control.textarea', '.fi-fo-textarea'],
    ['form.control.toggle-buttons', '.fi-fo-toggle-buttons'],
    ['form.field.help', '.fi-fo-field-content-col .fi-sc-text'],
    ['form.validation.error', '.fi-fo-field-wrp-error-message'],
    ['navigation.sidebar-label', '.fi-sidebar-item-label'],
    ['navigation.global-search', '.fi-global-search-field .fi-input'],
    ['dashboard.stats', '.fi-wi-stats-overview-stat-value'],
    ['dashboard.table', '.fi-wi-table .fi-ta-text'],
     ['infolist.entry.text', '.fi-in-text'],
     ['infolist.entry.key-value', '.fi-in-key-value th, .fi-in-key-value td'],
     ['infolist.entry.repeatable', '.fi-in-repeatable .fi-in-text, .fi-in-table-repeatable .fi-in-text'],
     ['navigation.login', '.fi-simple-header-heading, .fi-simple-header-subheading'],
     ['navigation.profile-menu', '.fi-user-menu-trigger-text, .fi-user-menu .fi-dropdown-list-item-label'],
    ['action.button', '.fi-btn, .fi-dropdown-list-item'],
    ['table.header', '.fi-ta-header'],
    ['modal.footer', '.fi-modal-footer > :not(.fi-modal-footer-actions)'],
    ['table.cell.text', '.fi-ta-text'],
    ['table.cell.image', '.fi-ta-image-limited-remaining-text'],
    ['navigation.sidebar-badge', '.fi-sidebar-item-badge-ctn .fi-badge'],
    ['support.badge', '.fi-badge'],
    ['support.breadcrumbs', '.fi-breadcrumbs'],
    ['support.input', '.fi-input'],
    ['support.link', '.fi-link'],
    ['support.pagination', '.fi-pagination'],
    ['support.tooltip', '.tippy-box'],
  ])('exports the verified global text mapping for %s', (targetId: string, selector: string): void => {
    const theme: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    theme.overrides = [{ targetId, controlId: 'color', scope: 'global', value: '#123456' }]

    const exportResult: ReturnType<typeof exportVanillaCss> = exportVanillaCss(theme)

    expect(exportResult.errors).toEqual([])
    expect(exportResult.css).toContain(`${selector} { color: #123456 !important; }`)
  })

  it('exports the verified tooltip background mapping on the tippy box selector', (): void => {
    const theme: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    theme.overrides = [{ targetId: 'support.tooltip', controlId: 'background', scope: 'global', value: '#123456' }]

    const exportResult: ReturnType<typeof exportVanillaCss> = exportVanillaCss(theme)

    expect(exportResult.errors).toEqual([])
    expect(exportResult.css).toContain('.tippy-box { --tippy-background-color: #123456 !important; }')
  })

  it('keeps the portable text-control export free of fixture selectors', (): void => {
    const theme: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    theme.overrides = [{ targetId: 'form.control.text', controlId: 'color', scope: 'global', value: '#123456' }]

    const exportResult: ReturnType<typeof exportVanillaCss> = exportVanillaCss(theme)

    expect(exportResult.css).toContain('.fi-fo-text-input .fi-input { color: #123456 !important; }')
    expect(exportResult.css).not.toContain('fi-ftb-product-price')
  })

  it('resolves the registered default state as the base variant selector', () => {
    const theme = createDefaultThemeState()
    theme.overrides = [{
      targetId: 'button.primary',
      controlId: 'background',
      scope: 'state',
      componentId: 'button',
      variantId: 'primary',
      stateId: 'default',
      value: '#111111',
    }]

    expect(exportVanillaCss(theme).css).toContain('.fi-btn.fi-color-primary:not(.fi-outlined) { background-color: #111111 !important; }')
    expect(exportVanillaCss(theme).errors).toEqual([])
  })

  it('exports padding from the shared projection and omits native edges', () => {
    const theme = { ...createDefaultThemeState(), schemaVersion: 5 as const, padding: [{ scope: 'global' as const, edges: { top: '8px', right: '0' as const } }] }

    const { css } = exportVanillaCss(theme)

    expect(css).toContain('.fi-fo-text-input .fi-input { padding-top: 8px !important; padding-right: 0 !important; }')
    expect(css).not.toContain('.fi-ta-cell {')
  })

  it('exports sparse border edges with the same light/dark physical projection as preview', () => {
    const theme = createDefaultCurrentThemeState()
    theme.borderEdges = [
      { targetId: 'table.container', controlId: 'border', edge: 'bottom', property: 'width', scope: 'global', value: 2, darkValue: 4 },
      { targetId: 'table.container', controlId: 'border', edge: 'bottom', property: 'color', scope: 'global', value: '#123456' },
    ]
    const { css, errors } = exportVanillaCss(theme)
    expect(errors).toEqual([])
    expect(css).toContain(':where(html:not(.dark)) .fi-ta-ctn {')
    expect(css).toContain('border-bottom-width: 2px !important')
    expect(css).toContain(':where(html.dark) .fi-ta-ctn {')
    expect(css).toContain('border-bottom-width: 4px !important')
    expect(css).toContain('border-bottom-color: #123456 !important')
  })

  it('exports a fresh fixture with fully explicit physical border parity', () => {
    const theme = createDefaultCurrentThemeState()
    theme.borderEdges = [
      { targetId: 'table.container', controlId: 'border', edge: 'top', property: 'width', scope: 'global', value: 1, darkValue: 2 },
      { targetId: 'table.container', controlId: 'border', edge: 'right', property: 'style', scope: 'global', value: 'dashed', darkValue: 'dashed' },
      { targetId: 'table.container', controlId: 'border', edge: 'bottom', property: 'style', scope: 'global', value: 'none' },
      { targetId: 'table.container', controlId: 'border', edge: 'left', property: 'color', scope: 'global', value: '#123456', darkValue: '#654321' },
    ]
    const { css, errors } = exportVanillaCss(theme)
    expect(errors).toEqual([])
    expect(css).toContain('border-top-width: 1px !important')
    expect(css).toContain('border-top-width: 2px !important')
    expect(css).toContain('border-right-style: dashed !important')
    expect(css).toContain('border-bottom-style: none !important')
    expect(css).toContain('border-left-color: #123456 !important')
    expect(css).toContain('border-left-color: #654321 !important')
  })
})
