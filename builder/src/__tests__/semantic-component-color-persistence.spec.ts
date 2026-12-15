import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, type Pinia } from 'pinia'
import { nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import App from '@/App.vue'
import { useThemeStore } from '@/stores/theme'
import type { ResolveRequest } from '@/models/theme.model'
import { HEAVY_APP_TEST_TIMEOUT, EXTENDED_HEAVY_APP_TEST_TIMEOUT } from './support/heavy-app-timeout'

const scopes = [
  ['global', '#101828', {}],
  ['component', '#fb2c36', { componentId: 'form' }],
  ['variant', '#123456', { componentId: 'form', variantId: 'default' }],
  ['state', '#654321', { componentId: 'form', variantId: 'default', stateId: 'focus' }],
] as const

describe('semantic component color persistence', { timeout: HEAVY_APP_TEST_TIMEOUT }, () => {
  it('writes each scope with only its valid context keys and reloads all records', async (): Promise<void> => {
    localStorage.clear()
    const firstPinia = createPinia(); const first = mount(App, { global: { plugins: [firstPinia] } }); const firstStore = useThemeStore(firstPinia)
    const componentsTab = first.findAll('[role="tab"]').find((tab) => tab.text().includes('Components'))
    await componentsTab!.trigger('click')
    for (const [scope, value] of scopes) { await first.get(`#product-name-${scope}-background`).setValue(value); await nextTick() }
    const records = firstStore.theme.overrides.filter((record) => record.targetId === 'form.product-name')
    for (const [scope, value, context] of scopes) {
      const record = records.find((candidate) => candidate.scope === scope)
      expect(record).toMatchObject({ targetId: 'form.product-name', controlId: 'background', scope, value, ...context })
      expect(record && Object.keys(record).filter((key) => ['componentId', 'variantId', 'stateId'].includes(key))).toEqual(Object.keys(context))
    }
    firstStore.saveTheme(); first.unmount(); firstStore.$dispose()
    const secondPinia = createPinia(); const second = mount(App, { global: { plugins: [secondPinia] } }); const secondStore = useThemeStore(secondPinia)
    expect(secondStore.theme.overrides.filter((record) => record.targetId === 'form.product-name')).toHaveLength(4)
    second.unmount(); secondStore.$dispose(); localStorage.clear()
  }, EXTENDED_HEAVY_APP_TEST_TIMEOUT)

  it.each([
    ['action.button', '#be123c'],
    ['table.header', '#2563eb'],
    ['table.cell.text', '#16a34a'],
    ['navigation.sidebar-badge', '#9333ea'],
  ])('keeps light and dark values separate and restores %s after reload', (targetId: string, lightValue: string): void => {
    localStorage.clear()
    const firstPinia: Pinia = createPinia()
    const first: VueWrapper = mount(App, { global: { plugins: [firstPinia] } })
    const firstStore: ReturnType<typeof useThemeStore> = useThemeStore(firstPinia)
    firstStore.setOverride({ targetId, controlId: 'color', scope: 'global', value: lightValue, mode: 'light' })
    firstStore.setOverride({ targetId, controlId: 'color', scope: 'global', value: '#0ea5e9', mode: 'dark' })

    expect(firstStore.resolve({ targetId, controlId: 'color', mode: 'light' })).toMatchObject({ value: lightValue, source: 'global' })
    expect(firstStore.resolve({ targetId, controlId: 'color', mode: 'dark' })).toMatchObject({ value: '#0ea5e9', source: 'global' })
    firstStore.resetOverride({ targetId, controlId: 'color', mode: 'dark' })
    expect(firstStore.resolve({ targetId, controlId: 'color', mode: 'dark' })).toMatchObject({ value: lightValue, source: 'global' })
    firstStore.undo()
    expect(firstStore.resolve({ targetId, controlId: 'color', mode: 'dark' })).toMatchObject({ value: '#0ea5e9', source: 'global' })
    firstStore.redo()
    expect(firstStore.resolve({ targetId, controlId: 'color', mode: 'dark' })).toMatchObject({ value: lightValue, source: 'global' })
    firstStore.saveTheme()
    first.unmount()
    firstStore.$dispose()

    const secondPinia: Pinia = createPinia()
    const second: VueWrapper = mount(App, { global: { plugins: [secondPinia] } })
    const secondStore: ReturnType<typeof useThemeStore> = useThemeStore(secondPinia)
    expect(secondStore.resolve({ targetId, controlId: 'color', mode: 'light' })).toMatchObject({ value: lightValue, source: 'global' })
    expect(secondStore.resolve({ targetId, controlId: 'color', mode: 'dark' })).toMatchObject({ value: lightValue, source: 'global' })
    second.unmount()
    secondStore.$dispose()
    localStorage.clear()
  })

  it('keeps verified primary-button variant and hover-state text colors independent across modes and history', (): void => {
    localStorage.clear()
    const pinia: Pinia = createPinia()
    const wrapper: VueWrapper = mount(App, { global: { plugins: [pinia] } })
    const store: ReturnType<typeof useThemeStore> = useThemeStore(pinia)
    const variantRequest: ResolveRequest = { targetId: 'button.primary', controlId: 'color', componentId: 'button', variantId: 'primary' }
    const stateRequest: ResolveRequest = { ...variantRequest, stateId: 'hover' }
    store.setOverride({ ...variantRequest, scope: 'variant', value: '#2563eb', mode: 'light' })
    store.setOverride({ ...stateRequest, scope: 'state', value: '#be123c', mode: 'dark' })

    expect(store.resolve({ ...stateRequest, mode: 'light' })).toMatchObject({ value: '#2563eb', source: 'variant' })
    expect(store.resolve({ ...stateRequest, mode: 'dark' })).toMatchObject({ value: '#be123c', source: 'state' })
    store.resetOverride({ ...stateRequest, mode: 'dark' })
    expect(store.resolve({ ...stateRequest, mode: 'dark' })).toMatchObject({ value: '#2563eb', source: 'variant' })
    store.undo()
    expect(store.resolve({ ...stateRequest, mode: 'dark' })).toMatchObject({ value: '#be123c', source: 'state' })
    store.redo()
    expect(store.resolve({ ...stateRequest, mode: 'dark' })).toMatchObject({ value: '#2563eb', source: 'variant' })
    store.saveTheme()
    wrapper.unmount()
    store.$dispose()

    const restoredPinia: Pinia = createPinia()
    const restored: VueWrapper = mount(App, { global: { plugins: [restoredPinia] } })
    const restoredStore: ReturnType<typeof useThemeStore> = useThemeStore(restoredPinia)
    expect(restoredStore.resolve({ ...stateRequest, mode: 'light' })).toMatchObject({ value: '#2563eb', source: 'variant' })
    expect(restoredStore.resolve({ ...stateRequest, mode: 'dark' })).toMatchObject({ value: '#2563eb', source: 'variant' })
    restored.unmount()
    restoredStore.$dispose()
    localStorage.clear()
  })
})
