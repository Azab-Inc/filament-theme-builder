import { describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'

import App from '../App.vue'
import { EXTENDED_HEAVY_APP_TEST_TIMEOUT } from './support/heavy-app-timeout'

describe('App contrast guidance reactivity', { timeout: EXTENDED_HEAVY_APP_TEST_TIMEOUT }, (): void => {
  it('updates contrast status through foundation edits, undo, and redo', async (): Promise<void> => {
    localStorage.clear()
    const wrapper: VueWrapper = mount(App, { global: { plugins: [createPinia()] } })
    const pairSelector: string = '[data-contrast-pair="text.muted-on-surface.page"]'

    await wrapper.get('#text-muted-light').setValue('#000000')
    expect(wrapper.get(pairSelector).attributes('data-contrast-status')).toBe('meets-guidance')

    await wrapper.get('#text-muted-light').setValue('#ffffff')
    expect(wrapper.get(pairSelector).attributes('data-contrast-status')).toBe('below-guidance')

    await wrapper.get('button[aria-label="Undo"]').trigger('click')
    expect(wrapper.get(pairSelector).attributes('data-contrast-status')).toBe('meets-guidance')

    await wrapper.get('button[aria-label="Redo"]').trigger('click')
    expect(wrapper.get(pairSelector).attributes('data-contrast-status')).toBe('below-guidance')
  })

  it('inherits light foundation edits into dark guidance until dark is explicitly edited', async (): Promise<void> => {
    localStorage.clear()
    const wrapper: VueWrapper = mount(App, { global: { plugins: [createPinia()] } })
    const pairSelector: string = '[data-contrast-pair="text.muted-on-surface.page"]'

    await wrapper.get('#text-muted-light').setValue('#111111')
    await wrapper.get('header button[aria-label="Dark mode"]').trigger('click')
    expect(wrapper.get('[data-contrast-guidance]').attributes('data-contrast-mode')).toBe('dark')
    expect(wrapper.get(pairSelector).text()).toContain('#111111')

    await wrapper.get('#text-muted-dark').setValue('#eeeeee')
    expect(wrapper.get(pairSelector).text()).toContain('#eeeeee')

    await wrapper.get('header button[aria-label="Light mode"]').trigger('click')
    expect(wrapper.get(pairSelector).text()).toContain('#111111')

    await wrapper.get('header button[aria-label="Dark mode"]').trigger('click')
    expect(wrapper.get(pairSelector).text()).toContain('#eeeeee')
  })

  it('keeps preview, save, export, and share controls available while showing a contrast warning', async (): Promise<void> => {
    localStorage.clear()
    const wrapper: VueWrapper = mount(App, { global: { plugins: [createPinia()] } })

    await wrapper.get('#text-muted-light').setValue('#ffffff')
    expect(wrapper.get('[data-contrast-pair="text.muted-on-surface.page"]').attributes('data-contrast-status')).toBe('below-guidance')
    expect(wrapper.find('iframe[title="Filament preview"]').exists()).toBe(true)
    expect(wrapper.get('button[aria-label="Save theme"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('button[aria-label="Share theme"]').attributes('disabled')).toBeUndefined()

    await wrapper.get('summary[aria-label="Export actions"]').trigger('click')
    const exportButton: ReturnType<VueWrapper['get']> = wrapper.get('button[aria-label="Export theme JSON"]')
    expect(exportButton.attributes('disabled')).toBeUndefined()
  })
})
