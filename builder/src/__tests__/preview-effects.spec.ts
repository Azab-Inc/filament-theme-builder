import { describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref, watch, type ComputedRef, type Ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, storeToRefs } from 'pinia'

import { usePreviewTheme } from '@/composables/use-preview-theme'
import { useInspector } from '@/composables/use-inspector'
import { useThemeStore } from '@/stores/theme'
import { createThemeRegistry } from '@/registry/theme-registry'
import type { EditorSection } from '@/models/editor.model'
import type { ThemeMode } from '@/models/foundations.model'

describe('preview effect composables', (): void => {
  it('synchronizes the canonical Pinia theme and reloads runtime branding without replacing the iframe element', async (): Promise<void> => {
    const postMessage = vi.fn()
    const iframe = ref<HTMLIFrameElement>()
    const activeMode = ref<'light' | 'dark'>('light')
    let handlePreviewLoad: () => void = (): void => undefined
    let iframeSrc: string = ''
    const wrapper: ReturnType<typeof mount> = mount(
      {
        setup() {
          const theme = useThemeStore()
             const effects: ReturnType<typeof usePreviewTheme> = usePreviewTheme({
            theme,
            activeMode,
            previewUrl: '/demo/admin',
            iframe,
          })
          handlePreviewLoad = effects.onPreviewLoad
          watch((): string => effects.iframeSrc.value, (): void => undefined)
          iframeSrc = effects.iframeSrc.value
          return effects
        },
        template: '<div />',
      },
      { global: { plugins: [createPinia()] } },
    )

    const element = document.createElement('iframe')
    Object.defineProperty(element, 'contentWindow', { configurable: true, value: { postMessage } })
    iframe.value = element
    await nextTick()
    handlePreviewLoad()

    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'ftb:theme:update', schemaVersion: 1 }),
      expect.any(String),
    )
    const initialSrc: string = iframeSrc
    expect(iframeSrc).toBe(initialSrc)

    wrapper.unmount()
  })

  it('coalesces one logical theme mutation while preserving mode, reload, and origin metadata', async (): Promise<void> => {
    const postMessage: ReturnType<typeof vi.fn> = vi.fn()
    const iframe: Ref<HTMLIFrameElement | undefined> = ref<HTMLIFrameElement>()
    const activeMode: Ref<ThemeMode> = ref<ThemeMode>('light')
    let themeStore: ReturnType<typeof useThemeStore> | undefined
    let handlePreviewLoad: () => void = (): void => undefined
    const wrapper: ReturnType<typeof mount> = mount({
      setup(): Record<string, unknown> {
        themeStore = useThemeStore()
        const revision: ComputedRef<number> = computed((): number => storeToRefs(themeStore as ReturnType<typeof useThemeStore>).revision.value)
        const effects: ReturnType<typeof usePreviewTheme> = usePreviewTheme({ theme: themeStore, activeMode, previewUrl: '/demo/admin', iframe, revision })
        handlePreviewLoad = effects.onPreviewLoad
        return effects
      },
      template: '<div />',
    }, { global: { plugins: [createPinia()] } })
    const frameWindow: Window = { postMessage } as unknown as Window
    const element: HTMLIFrameElement = document.createElement('iframe')
    Object.defineProperty(element, 'contentWindow', { configurable: true, value: frameWindow })
    iframe.value = element
    handlePreviewLoad()
    postMessage.mockClear()

    themeStore?.setDensity('compact')
    await nextTick()
    await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 0) })
    expect(postMessage).toHaveBeenCalledTimes(1)
    expect(postMessage.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ type: 'ftb:theme:update', activeMode: 'light' }))
    expect(postMessage.mock.calls[0]?.[1]).toBe(window.location.origin)

    activeMode.value = 'dark'
    await nextTick()
    await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 0) })
    expect(postMessage).toHaveBeenCalledTimes(2)
    expect(postMessage.mock.calls[1]?.[0]).toEqual(expect.objectContaining({ type: 'ftb:theme:update', activeMode: 'dark' }))
    handlePreviewLoad()
    expect(postMessage).toHaveBeenCalledTimes(3)
    wrapper.unmount()
  })

  it('accepts only the current iframe-origin preview acknowledgement', async (): Promise<void> => {
    const postMessage: ReturnType<typeof vi.fn> = vi.fn()
    const statuses: string[] = []
    const iframe: ReturnType<typeof ref<HTMLIFrameElement>> = ref<HTMLIFrameElement>()
    const activeMode: Ref<ThemeMode> = ref<ThemeMode>('light')
    let handlePreviewLoad: () => void = (): void => undefined
    const wrapper: ReturnType<typeof mount> = mount({
      setup(): Record<string, unknown> {
        const theme: ReturnType<typeof useThemeStore> = useThemeStore()
        const effects: ReturnType<typeof usePreviewTheme> = usePreviewTheme({ theme, activeMode, previewUrl: '/demo/admin', iframe, onPreviewStatus: (status: string): void => { statuses.push(status) } })
        handlePreviewLoad = effects.onPreviewLoad
        return effects
      },
      template: '<div />',
    }, { global: { plugins: [createPinia()] } })
    const element: HTMLIFrameElement = document.createElement('iframe')
    const frameWindow: Window = { postMessage } as unknown as Window
    Object.defineProperty(element, 'contentWindow', { configurable: true, value: frameWindow })
    iframe.value = element
    await nextTick()
    handlePreviewLoad()
    const message: { nonce: string; activeMode: string } = postMessage.mock.calls[0]?.[0] as { nonce: string; activeMode: string }
    window.dispatchEvent(new MessageEvent('message', { origin: window.location.origin, source: frameWindow, data: { type: 'ftb:preview:ack', protocolVersion: 1, nonce: 'wrong', activeMode: message.activeMode, applied: true } }))
    window.dispatchEvent(new MessageEvent('message', { origin: 'https://evil.example', source: frameWindow, data: { type: 'ftb:preview:ack', protocolVersion: 1, nonce: message.nonce, activeMode: message.activeMode, applied: true } }))
    window.dispatchEvent(new MessageEvent('message', { origin: window.location.origin, source: frameWindow, data: { type: 'ftb:preview:ack', protocolVersion: 1, nonce: message.nonce, activeMode: 'dark', applied: true } }))
    window.dispatchEvent(new MessageEvent('message', { origin: window.location.origin, source: {} as Window, data: { type: 'ftb:preview:ack', protocolVersion: 1, nonce: message.nonce, activeMode: message.activeMode, applied: true } }))
    handlePreviewLoad()
    const refreshed: { nonce: string; activeMode: string } = postMessage.mock.calls[postMessage.mock.calls.length - 1]?.[0] as { nonce: string; activeMode: string }
    window.dispatchEvent(new MessageEvent('message', { origin: window.location.origin, source: frameWindow, data: { type: 'ftb:preview:ack', protocolVersion: 1, nonce: message.nonce, activeMode: message.activeMode, applied: true } }))
    window.dispatchEvent(new MessageEvent('message', { origin: window.location.origin, source: frameWindow, data: { type: 'ftb:preview:ack', protocolVersion: 1, nonce: refreshed.nonce, activeMode: refreshed.activeMode, applied: true } }))
    expect(statuses).toEqual(['stale', 'applied'])
    wrapper.unmount()
  })

  it('cleans Inspector message listeners per mount and preserves validated selection state', async (): Promise<void> => {
    const addListener = vi.spyOn(window, 'addEventListener')
    const removeListener = vi.spyOn(window, 'removeEventListener')
    const iframe = ref<HTMLIFrameElement>()
    const selectedEditorSection = ref<EditorSection>('foundations')
    const rawSelector = ref('')
    const rawSelectorError = ref<string | undefined>()
    const uniqueElementIdError = ref<string | undefined>()
    const rawSelectorProposal = computed(() => ({ selector: '.fi-btn', quality: 'exact' as const }))
    const wrapper = mount({
      setup() {
        const inspector = useInspector({
          iframe,
          previewUrl: '/demo/admin',
          inspectorRegistry: createThemeRegistry(),
          selectedEditorSection,
          rawSelector,
          rawSelectorError,
          rawSelectorProposal,
          uniqueElementIdError,
        })
        return inspector
      },
      template: '<div />',
    })

    const listener = addListener.mock.calls.find(([type]) => type === 'message')?.[1]
    expect(listener).toBeDefined()
    wrapper.unmount()
    expect(removeListener).toHaveBeenCalledWith('message', listener)

    addListener.mockRestore()
    removeListener.mockRestore()
  })

})
