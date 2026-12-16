import { flushPromises, mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ThemeShareManager from '@/components/ThemeShareManager.vue'
import { useThemeStore } from '@/stores/theme'

let pinia: Pinia
const shareId: string = 'b'.repeat(32)

function jsonResponse(body: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

async function settle(): Promise<void> {
  await flushPromises()
  await new Promise((resolve: (value: void) => void): void => { setTimeout(resolve, 0) })
}

function shareDialog(): HTMLDialogElement {
  const element: HTMLDialogElement | null = document.body.querySelector<HTMLDialogElement>('dialog.theme-share-dialog')
  if (!element) throw new Error('Expected theme share dialog')
  return element
}

describe('ThemeShareManager', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    sessionStorage.clear()
    pinia = createPinia()
    setActivePinia(pinia)
  })
  afterEach((): void => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('creates a share link from custom CSS, copies it, and closes back to the trigger', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setCustomCss('.fi-btn { color: seagreen; }')
    const fetchMock: ReturnType<typeof vi.fn> = vi.fn(async (): Promise<Response> =>
      jsonResponse({ publicId: shareId, path: `/theme/${shareId}`, expiresAt: '2026-12-21T00:00:00+00:00' }, 201),
    )
    vi.stubGlobal('fetch', fetchMock)
    const writeText: ReturnType<typeof vi.fn> = vi.fn(async (): Promise<void> => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const wrapper: VueWrapper = mount(ThemeShareManager, { attachTo: document.body, global: { plugins: [pinia] } })
    const trigger: Omit<DOMWrapper<HTMLButtonElement>, 'exists'> = wrapper.get<HTMLButtonElement>('[aria-label="Share theme"]')

    await trigger.trigger('click')
    await settle()

    expect(shareDialog().open).toBe(true)
    expect(shareDialog().getAttribute('aria-labelledby')).toBe('theme-share-dialog-title')
    expect(shareDialog().querySelector('h2')?.textContent).toBe('Share theme')
    const shareInput: HTMLInputElement | null = shareDialog().querySelector<HTMLInputElement>('[aria-label="Share link"]')
    expect(shareInput?.value).toBe(`${window.location.origin}/theme/${shareId}`)
    expect(shareInput?.readOnly).toBe(true)
    expect(shareDialog().textContent).toContain('Share link ready')
    const body: { theme: { customCss: string } } = JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body)) as { theme: { customCss: string } }
    expect(body.theme.customCss).toBe('.fi-btn { color: seagreen; }')

    shareDialog().querySelector<HTMLButtonElement>('[aria-label="Copy share link"]')?.click()
    await settle()
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/theme/${shareId}`)
    expect(shareDialog().textContent).toContain('Share link copied to clipboard.')

    shareDialog().querySelector<HTMLButtonElement>('[aria-label="Close share theme"]')?.click()
    await settle()
    expect(shareDialog().open).toBe(false)
    expect(document.activeElement).toBe(trigger.element)
    wrapper.unmount()
  })

  it('reports an invalid server response without exposing a share link', async (): Promise<void> => {
    vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => jsonResponse({ error: 'invalid_theme' }, 422)))
    const wrapper: VueWrapper = mount(ThemeShareManager, { attachTo: document.body, global: { plugins: [pinia] } })

    await wrapper.get('[aria-label="Share theme"]').trigger('click')
    await settle()

    expect(shareDialog().open).toBe(true)
    expect(shareDialog().querySelector('[role="alert"]')?.textContent).toContain('invalid')
    expect(shareDialog().querySelector('[aria-label="Share link"]')).toBeNull()
    wrapper.unmount()
  })
})
