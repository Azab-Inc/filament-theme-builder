import { describe, expect, it } from 'vitest'
import { createPinia } from 'pinia'
import { mount, type VueWrapper } from '@vue/test-utils'
import App from '@/App.vue'
import { HEAVY_APP_TEST_TIMEOUT } from './support/heavy-app-timeout'
import ThemeExportHandoffDialog from '@/components/ThemeExportHandoffDialog.vue'

describe('Clarity masking attributes', (): void => {
  it('masks the editor workspace, custom CSS panel, and preview iframe region', { timeout: HEAVY_APP_TEST_TIMEOUT }, (): void => {
    window.history.replaceState({}, '', '/')
    const wrapper: VueWrapper = mount(App, { global: { plugins: [createPinia()] } })

    expect(wrapper.get('[data-editor-content]').attributes('data-clarity-mask')).toBe('true')
    expect(wrapper.get('#editor-panel-advanced').attributes('data-clarity-mask')).toBe('true')
    expect(wrapper.get('[data-preview-viewport]').attributes('data-clarity-mask')).toBe('true')
    expect(wrapper.get('iframe[title="Filament preview"]').element.closest('[data-clarity-mask="true"]')).not.toBeNull()

    wrapper.unmount()
  })

  it('masks generated export handoff content', async (): Promise<void> => {
    const wrapper: VueWrapper = mount(ThemeExportHandoffDialog, {
      props: { syntax: 'vanilla', strategy: 'minimal' },
      attachTo: document.body,
      global: { plugins: [createPinia()] },
    })

    const dialog: Element | null = document.body.querySelector('dialog.theme-export-handoff-dialog')
    expect(dialog?.getAttribute('data-clarity-mask')).toBe('true')

    wrapper.unmount()
    document.body.innerHTML = ''
  })
})
