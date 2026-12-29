const classCompoundPattern: string = String.raw`\.fi-[A-Za-z0-9_-]+(?:\.fi-[A-Za-z0-9_-]+)*`
const legacySelectorPattern: RegExp = new RegExp(`^(?:${classCompoundPattern})(?:(?:\\s+)?\\.fi-[A-Za-z0-9_-]+)*(?::not\\(\\[id="form\\.product_name"\\]\\))?(?:\\[for="form\\.[A-Za-z0-9_-]+"\\])?(?:::placeholder)?$`)
const boundedChildSelectorPattern: RegExp = new RegExp(`^(?:div|${classCompoundPattern})\\s*>\\s*${classCompoundPattern}$`)
const boundedSiblingSelectorPattern: RegExp = new RegExp(`^${classCompoundPattern}\\s*\\+\\s*${classCompoundPattern}$`)
const schemaTextExcludingFieldHelpSelector: string = '.fi-sc-text:not(.fi-fo-field-content-col .fi-sc-text)'
const modalFooterSlotTextSelector: string = '.fi-modal-footer > :not(.fi-modal-footer-actions)'
const unorderedListTextSelector: string = '.fi-sc-unordered-list > li > .fi-sc-text'
const infolistKeySelector: string = '.fi-in-key-value th'
const infolistValueSelector: string = '.fi-in-key-value td'
const infolistFlexRawTextSelector: string = '.fi-sc-flex > .fi-growable:not(:has(.fi-in-text)) > span'

export const tippySelectors: readonly string[] = ['.tippy-box', '.tippy-arrow']

export function isSafeRegistrySelector(value: unknown): value is string {
  return typeof value === 'string'
    && value === value.trim()
    && (tippySelectors.includes(value)
      || legacySelectorPattern.test(value)
      || boundedChildSelectorPattern.test(value)
      || boundedSiblingSelectorPattern.test(value)
      || value === schemaTextExcludingFieldHelpSelector
       || value === modalFooterSlotTextSelector
       || value === unorderedListTextSelector
       || value === infolistKeySelector
       || value === infolistValueSelector
       || value === infolistFlexRawTextSelector)
    || value === '.fi-btn.fi-color-primary:not(.fi-outlined)'
}
