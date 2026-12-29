import type { RegistryEntry } from '@/models/theme-registry.model'
import { SUPPORTED_FILAMENT_COMPATIBILITY } from '@/registry/theme-registry-catalog-constants'

function formEntry(id: string, label: string, selectors: readonly string[], controls: readonly RegistryEntry['controls'][number][] = []): RegistryEntry {
  return {
    id,
    label,
    family: 'form',
    selectors,
    controls,
    variants: [],
    states: [],
    filamentCompatibility: SUPPORTED_FILAMENT_COMPATIBILITY,
  }
}

function infolistEntry(id: string, label: string, selectors: readonly string[], controls: readonly RegistryEntry['controls'][number][] = []): RegistryEntry {
  return { ...formEntry(id, label, selectors, controls), family: 'infolist' }
}

export const formRegistryEntries: readonly RegistryEntry[] = [
  formEntry('form.control.builder', 'Builder control', ['.fi-fo-builder'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.checkbox', 'Checkbox control', ['.fi-checkbox-input + .fi-fo-field-label-content'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.checkbox-list', 'Checkbox list control', ['.fi-fo-checkbox-list'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.code-editor', 'Code editor control', ['.fi-fo-code-editor'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.color-picker', 'Color picker control', ['.fi-fo-color-picker .fi-input'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.date', 'Date control', ['.fi-fo-date-time-picker'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.file-upload', 'File upload control', ['.fi-fo-file-upload'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.key-value', 'Key-value control', ['.fi-fo-key-value'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.markdown-editor', 'Markdown editor control', ['.fi-fo-markdown-editor'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.modal-table-select', 'Modal table select control', [
    '.fi-fo-modal-table-select',
  ], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.one-time-code', 'One-time code control', ['.fi-one-time-code-input-ctn'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.radio', 'Radio control', ['.fi-fo-radio', '.fi-radio-input'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.rich-editor', 'Rich editor control', ['.fi-fo-rich-editor'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.select', 'Select control', ['.fi-fo-select', '.fi-select-input'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.slider', 'Slider control', ['.fi-fo-slider'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.tags-input', 'Tags input control', ['.fi-fo-tags-input'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.text', 'Text control', ['.fi-fo-text-input', '.fi-fo-text-input .fi-input'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.textarea', 'Textarea control', ['.fi-fo-textarea'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.toggle', 'Toggle control', ['.fi-fo-toggle', '.fi-toggle'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.control.toggle-buttons', 'Toggle buttons control', ['.fi-fo-toggle-buttons', '.fi-fo-toggle-buttons-input'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.field', 'Form field', ['.fi-fo-field'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.actions', 'Actions layout', ['.fi-sc-actions'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.callout', 'Callout layout', ['.fi-callout', '.fi-sc-callout'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.empty-state', 'Empty state layout', [
    '.fi-empty-state',
    '.fi-sc-empty-state',
  ], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.fieldset', 'Fieldset layout', ['.fi-fieldset', '.fi-ftb-product-fieldset'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.flex', 'Flex layout', ['.fi-sc-flex'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.fused-group', 'Fused group layout', ['.fi-sc-fused-group', '.fi-ftb-product-fused-group'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.form', 'Schema form layout', ['.fi-sc.fi-grid', '.fi-ftb-product-schema-form'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.grid', 'Grid layout', ['div > .fi-grid.fi-sc', '.fi-ftb-product-grid', '.fi-grid'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.icon', 'Icon layout', ['.fi-sc-icon']),
  formEntry('form.layout.image', 'Image layout', ['.fi-sc-image']),
  formEntry('form.layout.repeater', 'Repeater layout', ['.fi-fo-repeater'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.tabs', 'Tab labels', ['.fi-tabs-item-label', '.fi-tabs'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.text', 'Text layout', ['.fi-sc-text:not(.fi-fo-field-content-col .fi-sc-text)'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.unordered-list', 'Unordered list layout', ['.fi-sc-unordered-list > li > .fi-sc-text'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.layout.wizard', 'Wizard layout', [
    '.fi-sc-wizard-header-step-label',
    '.fi-sc-wizard-header-step-description',
  ], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.section', 'Section layout', ['.fi-section-header-heading', '.fi-section-header-description', '.fi-section'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.product-reference', 'Product reference', ['.fi-ftb-product-reference'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.contact-phone-placeholder', 'Contact phone placeholder', ['.fi-ftb-contact-phone::placeholder'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.field.help', 'Form field help text', ['.fi-fo-field-content-col .fi-sc-text', '.fi-ftb-contact-phone-help'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  formEntry('form.validation.error', 'Form validation error', ['.fi-fo-field-wrp-error-message'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  infolistEntry('infolist.entry.color', 'Infolist color entry', ['.fi-in-color']),
  infolistEntry('infolist.entry.code', 'Infolist code entry', ['.fi-in-code'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  infolistEntry('infolist.entry.icon', 'Infolist icon entry', ['.fi-in-icon']),
  infolistEntry('infolist.entry.image', 'Infolist image entry', ['.fi-in-image']),
  infolistEntry('infolist.entry.key-value', 'Infolist key-value entry', ['.fi-in-key-value th', '.fi-in-key-value td'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  infolistEntry('infolist.entry.repeatable', 'Infolist repeatable entry', [
    '.fi-in-repeatable .fi-in-text',
    '.fi-in-table-repeatable .fi-in-text',
  ], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
  { ...infolistEntry('infolist.entry.text', 'Infolist text entry', ['.fi-in-text']), controls: [{ id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } }] },
  infolistEntry('infolist.layout.flex', 'Infolist Flex raw text', ['.fi-sc-flex > .fi-growable:not(:has(.fi-in-text)) > span'], [
    { id: 'color', valueType: 'color', constraints: { pattern: /^#[\da-f]{6}$/i } },
  ]),
]
