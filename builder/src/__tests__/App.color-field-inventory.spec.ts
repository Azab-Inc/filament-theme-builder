import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import App from '@/App.vue'
import ColorField from '@/components/ColorField.vue'
import { useThemeStore } from '@/stores/theme'
import { PALETTE_NAMES } from '@/models/foundations.model'
import { HEAVY_APP_TEST_TIMEOUT } from './support/heavy-app-timeout'

describe('production-composed color field inventory', { timeout: HEAVY_APP_TEST_TIMEOUT }, () => {
  it('renders the Product name foreground text field alongside the existing background field', (): void => {
    localStorage.clear()
    window.history.replaceState({}, '', '/')
    const wrapper: VueWrapper = mount(App, { global: { plugins: [createPinia()] } })

    expect(wrapper.get('#product-name-global-color').attributes('aria-label')).toBe('Product name global text color')
    expect(wrapper.get('[aria-label="Reset Product name global text color"]')).toBeTruthy()
    expect(wrapper.get('#product-name-label-global-color').attributes('aria-label')).toBe('Product name field label global text color')

    wrapper.unmount()
    localStorage.clear()
  })

  it('renders the registry-driven action button foreground field', (): void => {
    localStorage.clear()
    window.history.replaceState({}, '', '/')
    const wrapper: VueWrapper = mount(App, { global: { plugins: [createPinia()] } })

    expect(wrapper.get('#action-button-global-color').attributes('aria-label')).toBe('Action button global text color')

    wrapper.unmount()
    localStorage.clear()
  })

  it.each([
    ['modal-content', 'Modal content'],
    ['modal-heading', 'Modal heading'],
    ['notification-item', 'Notification item'],
    ['notification-success-item', 'Success notification item'],
    ['dashboard-stats', 'Dashboard stats'],
    ['dashboard-chart-text', 'Dashboard chart text'],
    ['infolist-entry-text', 'Infolist text entry'],
    ['product-reference', 'Product reference'],
    ['form-contact-phone-placeholder', 'Contact phone placeholder'],
    ['form-control-select', 'Order status select'],
    ['form-control-radio', 'Preferred contact method'],
    ['form-control-date', 'Product launch date'],
    ['form-control-file-upload', 'Product image upload'],
    ['form-control-key-value', 'Product attributes'],
    ['form-control-text', 'Product price text input'],
    ['form-field', 'Contact phone field wrapper'],
    ['form-layout-actions', 'Form actions'],
    ['form-layout-callout', 'Form callout'],
    ['form-layout-empty-state', 'Form empty state'],
    ['form-layout-fieldset', 'Form fieldset'],
    ['form-layout-form', 'Form schema'],
    ['form-layout-fused-group', 'Form fused group'],
    ['form-layout-grid', 'Form grid'],
    ['form-control-textarea', 'Order status note'],
    ['form-control-toggle-buttons', 'Status presentation buttons'],
    ['form-control-toggle', 'Product availability'],
    ['form-field-help', 'Form field help'],
    ['form-validation-error', 'Form validation error'],
    ['navigation-sidebar-label', 'Sidebar navigation label'],
    ['navigation-global-search', 'Global search'],
  ])('renders the registry-driven %s foreground field', (fieldPrefix: string, label: string): void => {
    localStorage.clear()
    window.history.replaceState({}, '', '/')
    const wrapper: VueWrapper = mount(App, { global: { plugins: [createPinia()] } })

    expect(wrapper.get(`#${fieldPrefix}-global-color`).attributes('aria-label')).toBe(`${label} global text color`)

    wrapper.unmount()
    localStorage.clear()
  })

  it.each([
    ['table-header', 'Table header'],
    ['table-cell-text', 'Table text cell'],
    ['navigation-sidebar-badge', 'Sidebar navigation badge'],
  ])('renders the registry-driven %s foreground field', (fieldPrefix: string, label: string): void => {
    localStorage.clear()
    window.history.replaceState({}, '', '/')
    const wrapper: VueWrapper = mount(App, { global: { plugins: [createPinia()] } })

    expect(wrapper.get(`#${fieldPrefix}-global-color`).attributes('aria-label')).toBe(`${label} global text color`)

    wrapper.unmount()
    localStorage.clear()
  })

  it.each([
    ['button-primary', 'Primary button', 'variant'],
    ['button-primary', 'Primary button', 'state'],
    ['button-secondary', 'Secondary button', 'variant'],
    ['button-secondary', 'Secondary button', 'state'],
  ])('renders the verified %s %s foreground field', (fieldPrefix: string, label: string, scope: string): void => {
    localStorage.clear()
    window.history.replaceState({}, '', '/')
    const wrapper: VueWrapper = mount(App, { global: { plugins: [createPinia()] } })

    expect(wrapper.get(`#${fieldPrefix}-${scope}-color`).attributes('aria-label')).toContain(`${label} ${scope} text color`)

    wrapper.unmount()
    localStorage.clear()
  })

  it('wires toolbar, every palette/mode, semantic scopes and raw colors without writes on opening', async (): Promise<void> => {
    localStorage.clear()
    window.history.replaceState({}, '', '/')
    const pinia = createPinia()
    const wrapper = mount(App, { global: { plugins: [pinia] } })
    const store = useThemeStore(pinia)
    const before = JSON.stringify(store.theme)
      expect(wrapper.findAllComponents(ColorField)).toHaveLength(95)
    expect(wrapper.get('input[aria-label="Primary color"]').attributes('type')).toBe('color')
    for (const mode of ['light', 'dark']) {
      await wrapper.get(`[aria-label="${mode === 'light' ? 'Light' : 'Dark'} mode"]`).trigger('click')
      expect(wrapper.findAll('input[type="text"][id$="surface"]')).toHaveLength(6)
      expect(wrapper.findAll(`input[id^="border-"][id$="-${mode}"]`)).toHaveLength(2)
      expect(wrapper.findAll(`input[id^="text-"][id$="-${mode}"]`)).toHaveLength(3)
    }
    for (const name of PALETTE_NAMES) {
      await wrapper.get(`[data-palette-header="${name}"]`).trigger('click')
      expect(wrapper.findAllComponents(ColorField)).toHaveLength(107)
      expect(wrapper.findAll(`input[id^="${name}-shade-"][type="text"]`)).toHaveLength(11)
    }
    for (const scope of ['global', 'component', 'variant', 'state']) {
      expect(wrapper.get(`#product-name-${scope}-background`).attributes('aria-label')).toBe(`Product name ${scope} background`)
    }
    const iframe = wrapper.get('iframe').element as HTMLIFrameElement
    const frameWindow = { postMessage: () => undefined } as unknown as Window
    Object.defineProperty(iframe, 'contentWindow', { configurable: true, value: frameWindow })
    await wrapper.get('[aria-label="Inspector"]').trigger('click')
    window.dispatchEvent(new MessageEvent('message', {
      origin: window.location.origin, source: frameWindow,
      data: { type: 'ftb:inspector:select', protocolVersion: 1, target: { candidateSelectors: ['.fi-btn'], classNames: ['fi-btn'] } },
    }))
    await nextTick()
      expect(wrapper.findAllComponents(ColorField)).toHaveLength(110)
    for (const id of ['raw-color', 'raw-background-color', 'raw-border-color']) {
      expect(wrapper.get(`[data-color-field="${id}"] input[type="color"]`).element.tagName).toBe('INPUT')
    }
    expect(wrapper.find('[data-color-field="raw-border-width"]').exists()).toBe(false)
    for (const field of wrapper.findAllComponents(ColorField)) {
      expect(field.get('input[type="color"]').element.tagName).toBe('INPUT')
      expect(field.get('button[aria-label$="from Tailwind palette"]').element.tagName).toBe('BUTTON')
    }
    expect(JSON.stringify(store.theme)).toBe(before)
    wrapper.unmount()
    store.$dispose()
    localStorage.clear()
  }, HEAVY_APP_TEST_TIMEOUT)
})
