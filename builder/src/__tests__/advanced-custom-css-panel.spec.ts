import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import AdvancedCustomCssPanel from '@/components/AdvancedCustomCssPanel.vue'
import { MAX_CUSTOM_CSS_LENGTH } from '@/utils/custom-css-validation'

describe('AdvancedCustomCssPanel', (): void => {
  it('renders the active custom CSS editor with limits, status, and reset', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(AdvancedCustomCssPanel, {
      props: { active: true, value: '.fi-btn { color: red; }', error: undefined, maxLength: MAX_CUSTOM_CSS_LENGTH },
    })
    const textarea: ReturnType<typeof wrapper.get> = wrapper.get('#advanced-custom-css')

    expect(wrapper.get('[data-editor-section="advanced"]').attributes('role')).toBe('tabpanel')
    expect(wrapper.get('h2').text()).toBe('Advanced custom CSS escape hatch')
    expect(wrapper.text()).toContain('only when the visual controls cannot express the change')
    expect((textarea.element as HTMLTextAreaElement).value).toBe('.fi-btn { color: red; }')
    expect(textarea.attributes('maxlength')).toBe(String(MAX_CUSTOM_CSS_LENGTH))
    expect(wrapper.get('[role="status"]').text()).toBe('Custom CSS is valid.')

    await wrapper.get('button[data-reset-custom-css]').trigger('click')
    expect(wrapper.emitted('reset')).toHaveLength(1)
  })

  it('shows a validation error and emits edited text', async (): Promise<void> => {
    const wrapper: ReturnType<typeof mount> = mount(AdvancedCustomCssPanel, {
      props: { active: true, value: '@import "x.css";', error: 'Custom CSS contains an unsupported at-rule', maxLength: MAX_CUSTOM_CSS_LENGTH },
    })
    const textarea: ReturnType<typeof wrapper.get> = wrapper.get('#advanced-custom-css')

    expect(textarea.attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('[role="alert"]').text()).toBe('Custom CSS contains an unsupported at-rule')

    await textarea.setValue('.fi-btn { color: blue; }')
    expect(wrapper.emitted('input')?.[0]).toEqual(['.fi-btn { color: blue; }'])
  })
})
