import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ThemeImportDialog from '@/components/ThemeImportDialog.vue'
import { useThemeStore } from '@/stores/theme'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'

const shareId: string = 'c'.repeat(32)

function jsonResponse(body: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

async function settle(): Promise<void> {
  await flushPromises()
  await new Promise((resolve: (value: void) => void): void => { setTimeout(resolve, 0) })
}

function previewDialog(): HTMLDialogElement {
  const element: HTMLDialogElement | null = document.body.querySelector<HTMLDialogElement>('dialog[aria-label="Import preview"]')
  if (!element) throw new Error('Expected import preview dialog')
  return element
}

describe('ThemeImportDialog shared theme path', (): void => {
  let pinia: Pinia
  beforeEach((): void => {
    localStorage.clear()
    sessionStorage.clear()
    pinia = createPinia()
    setActivePinia(pinia)
    window.history.replaceState({}, '', '/')
  })
  afterEach((): void => {
    window.history.replaceState({}, '', '/')
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('loads /theme/<id> into the existing preview and confirms a new local theme', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const oldThemeId: string = store.activeThemeId
    const oldCount: number = store.themes.length
    const theme: ReturnType<typeof serializeCanonicalTheme> = serializeCanonicalTheme(store.theme)
    theme.foundations.surfaces.page.dark = '#101010'
    vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => jsonResponse({ publicId: shareId, expiresAt: '2026-12-21T00:00:00+00:00', theme })))
    window.history.replaceState({}, '', `/theme/${shareId}`)

    const wrapper: VueWrapper = mount(ThemeImportDialog, { attachTo: document.body, global: { plugins: [pinia] } })
    await settle()
    await vi.waitFor((): void => {
      expect(previewDialog().querySelector('[aria-label="Theme name"]')).not.toBeNull()
    }, { timeout: 2000 })

    expect(previewDialog().open).toBe(true)
    expect(store.themes).toHaveLength(oldCount)
    expect(store.activeThemeId).toBe(oldThemeId)
    expect(previewDialog().querySelector<HTMLInputElement>('[aria-label="Theme name"]')?.value).toContain('Shared theme')

    previewDialog().querySelector<HTMLButtonElement>('[aria-label="Confirm import"]')?.click()
    await settle()

    expect(store.themes).toHaveLength(oldCount + 1)
    expect(store.themes.some((item: { id: string }): boolean => item.id === oldThemeId)).toBe(true)
    wrapper.unmount()
  })

  it('shows a friendly fallback with a path back to a new theme for an unavailable link', async (): Promise<void> => {
    vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => jsonResponse({ error: 'not_found' }, 404)))
    window.history.replaceState({}, '', `/theme/${shareId}`)

    const wrapper: VueWrapper = mount(ThemeImportDialog, { attachTo: document.body, global: { plugins: [pinia] } })
    await settle()
    expect(previewDialog().open).toBe(true)
    expect(previewDialog().querySelector('[role="alert"]')?.textContent).toContain('not available')
    const newTheme: HTMLAnchorElement | null = previewDialog().querySelector<HTMLAnchorElement>('[aria-label="Start a new theme"]')
    expect(newTheme?.getAttribute('href')).toBe('/')
    wrapper.unmount()
  })
})
