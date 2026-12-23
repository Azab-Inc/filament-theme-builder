import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'

import { usePreviewTheme } from '@/composables/use-preview-theme'
import { useThemeStore } from '@/stores/theme'

describe('preview theme state effects', () => {
  it('posts foundation, icon, branding, and raw override changes from canonical Pinia state', async () => {
    const postMessage = vi.fn()
    const iframeElement = document.createElement('iframe')
    Object.defineProperty(iframeElement, 'contentWindow', {
      configurable: true,
      value: { postMessage },
    })
    const iframe = ref<HTMLIFrameElement | undefined>(iframeElement)
    let themeStore: ReturnType<typeof useThemeStore> | undefined
    let effects: ReturnType<typeof usePreviewTheme> | undefined
    const wrapper = mount(
      {
        setup() {
          themeStore = useThemeStore()
          effects = usePreviewTheme({
            theme: themeStore,
            activeMode: ref('light'),
            previewUrl: '/demo/admin',
            iframe,
          })
          return {}
        },
        template: '<div />',
      },
      { global: { plugins: [createPinia()] } },
    )
    postMessage.mockClear()
    type PostedTheme = { theme: { foundations: { density?: string }; icons: { pack: string }; branding: { appName: string }; rawOverrides: unknown[] } }
    const waitForPostedTheme: (matches: (message: PostedTheme) => boolean) => Promise<PostedTheme> = async (matches: (message: PostedTheme) => boolean): Promise<PostedTheme> => {
      for (let attempt: number = 0; attempt < 50; attempt += 1) {
        const message: PostedTheme | undefined = postMessage.mock.lastCall?.[0] as PostedTheme | undefined
        if (message !== undefined && matches(message)) return message
        await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 0) })
      }
      throw new Error('Timed out waiting for the intended preview theme message')
    }

    themeStore?.setFoundation('density', 'compact')
    const densityMessage: PostedTheme = await waitForPostedTheme((message: PostedTheme): boolean => message.theme.foundations.density === 'compact')
    expect(densityMessage.theme.foundations.density).toBe('compact')

    themeStore?.setIconPack('solid')
    const iconMessage: PostedTheme = await waitForPostedTheme((message: PostedTheme): boolean => message.theme.icons.pack === 'solid')
    expect(iconMessage.theme.icons.pack).toBe('solid')

    themeStore?.setBrandingSetting('appName', 'Acme')
    const brandingMessage: PostedTheme = await waitForPostedTheme((message: PostedTheme): boolean => message.theme.branding.appName === 'Acme')
    expect(brandingMessage.theme.branding.appName).toBe('Acme')
    expect(effects?.iframeSrc.value).toContain('ftb_branding=')

    themeStore?.setRawOverride('.fi-btn', 'color', '#0f766e')
    const rawOverrideMessage: PostedTheme = await waitForPostedTheme((message: PostedTheme): boolean => JSON.stringify(message.theme.rawOverrides) === JSON.stringify([
      { selector: '.fi-btn', properties: { color: '#0f766e' } },
    ]))
    expect(rawOverrideMessage.theme.rawOverrides).toEqual([
      { selector: '.fi-btn', properties: { color: '#0f766e' } },
    ])

    wrapper.unmount()
  })

  it('posts V5 state and shared padding projection without persisting derived data', async () => {
    const postMessage = vi.fn()
    const iframeElement = document.createElement('iframe')
    Object.defineProperty(iframeElement, 'contentWindow', { configurable: true, value: { postMessage } })
    const iframe = ref<HTMLIFrameElement | undefined>(iframeElement)
    let store: ReturnType<typeof useThemeStore> | undefined
    const wrapper = mount({ setup() { store = useThemeStore(); usePreviewTheme({ theme: store, activeMode: ref('light'), previewUrl: '/demo/admin', iframe }); return {} }, template: '<div />' }, { global: { plugins: [createPinia()] } })
    const message = postMessage.mock.lastCall?.[0]
    expect(message.theme.schemaVersion).toBe(11)
    expect(message.theme.padding).toEqual([])
    expect(message.paddingProjection).toEqual({ schemaVersion: 1, rules: [] })
    expect(message.chartProjection).toEqual({ schemaVersion: 1, mode: 'light', charts: {} })
    expect(store?.theme.schemaVersion).toBe(11)
    wrapper.unmount()
  })
})
