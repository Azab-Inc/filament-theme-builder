import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, type Pinia } from 'pinia'
import { compile } from 'tailwindcss'
import App from '@/App.vue'
import { useThemeStore } from '@/stores/theme'
import { HEAVY_APP_TEST_TIMEOUT } from './support/heavy-app-timeout'

describe('theme CSS export options', { timeout: HEAVY_APP_TEST_TIMEOUT }, (): void => {
  beforeEach((): void => { localStorage.clear(); sessionStorage.clear() })

  it('defaults to vanilla Minimal and copies selected Tailwind Fully Explicit output without theme/history mutations', async (): Promise<void> => {
    const writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>> = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    const pinia: Pinia = createPinia()
    const wrapper: VueWrapper = mount(App, { global: { plugins: [pinia] } })
    const store: ReturnType<typeof useThemeStore> = useThemeStore(pinia)
    try {
      expect((wrapper.get('select[aria-label="Export syntax"]').element as HTMLSelectElement).value).toBe('vanilla')
      expect((wrapper.get('select[aria-label="Export strategy"]').element as HTMLSelectElement).value).toBe('minimal')
      store.setOverride({ targetId: 'dashboard.chart', controlId: 'line-tension', scope: 'global', value: 0.25 })
      const before: string = JSON.stringify(store.theme)
      const revision: number = store.revision
      await wrapper.get('select[aria-label="Export syntax"]').setValue('tailwind')
      await wrapper.get('select[aria-label="Export strategy"]').setValue('fully-explicit')
      await wrapper.get('button[aria-label="Copy Tailwind CSS"]').trigger('click')
      expect(writeText).toHaveBeenCalledOnce()
      expect(writeText.mock.calls[0]![0]).toContain('@apply ftb-')
      const compiler: Awaited<ReturnType<typeof compile>> = await compile(writeText.mock.calls[0]![0])
      expect(compiler.build([])).toContain('--chart-line-tension: 0.25')
      expect(wrapper.get('[data-export-status]').text()).toContain('Tailwind CSS copied')
      expect(JSON.stringify(store.theme)).toBe(before)
      expect(store.revision).toBe(revision)
    } finally { wrapper.unmount() }
  })
})
