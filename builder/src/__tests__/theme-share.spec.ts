import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { useThemeImport } from '@/composables/use-theme-import'
import type { ThemeShareCreateResult } from '@/models/theme-share-create-result.model'
import type { ThemeShareFetchResult } from '@/models/theme-share-fetch-result.model'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'
import {
  createThemeShare,
  fetchThemeShare,
  shareIdFromPath,
  shareUrl,
} from '@/utils/theme-share'

const shareId: string = 'a'.repeat(32)

function jsonResponse(body: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('theme share client', (): void => {
  beforeEach((): void => { localStorage.clear(); sessionStorage.clear(); setActivePinia(createPinia()) })
  afterEach((): void => { vi.unstubAllGlobals() })

  it('extracts only well-formed share paths and builds origin links', (): void => {
    expect(shareIdFromPath(`/theme/${shareId}`)).toBe(shareId)
    expect(shareIdFromPath(`/theme/${shareId}/`)).toBe(shareId)
    expect(shareIdFromPath('/theme/not-an-id')).toBeNull()
    expect(shareIdFromPath('/theme/../api/shares')).toBeNull()
    expect(shareIdFromPath('/builder')).toBeNull()
    expect(shareUrl('http://127.0.0.1:4175/', shareId)).toBe(
      `http://127.0.0.1:4175/theme/${shareId}`,
    )
  })

  it('posts the canonical theme including custom CSS and returns the share link metadata', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setCustomCss('.fi-btn { color: rebeccapurple; }')
    const theme: ReturnType<typeof serializeCanonicalTheme> = serializeCanonicalTheme(store.theme)
    const fetchMock: ReturnType<typeof vi.fn> = vi.fn(async (): Promise<Response> =>
      jsonResponse({ publicId: shareId, path: `/theme/${shareId}`, expiresAt: '2026-12-21T00:00:00+00:00' }, 201),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result: ThemeShareCreateResult = await createThemeShare(theme)

    expect(result).toEqual({
      ok: true,
      value: { publicId: shareId, path: `/theme/${shareId}`, expiresAt: '2026-12-21T00:00:00+00:00' },
    })
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init]: [string, RequestInit] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/shares')
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ theme })
    expect((JSON.parse(String(init.body)) as { theme: { customCss: string } }).theme.customCss).toBe(
      '.fi-btn { color: rebeccapurple; }',
    )
  })

  it('fetches a share theme and maps missing and expired links to safe errors', async (): Promise<void> => {
    vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => jsonResponse({ publicId: shareId, expiresAt: '2026-12-21T00:00:00+00:00', theme: { schemaVersion: 10 } })))
    const found: ThemeShareFetchResult = await fetchThemeShare(shareId)
    expect(found).toMatchObject({ ok: true, value: { publicId: shareId } })

    vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => jsonResponse({ error: 'not_found' }, 404)))
    await expect(fetchThemeShare(shareId)).resolves.toEqual({ ok: false, error: 'not_found' })

    vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => jsonResponse({ error: 'expired' }, 410)))
    await expect(fetchThemeShare(shareId)).resolves.toEqual({ ok: false, error: 'expired' })

    vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => { throw new Error('offline') }))
    await expect(fetchThemeShare(shareId)).resolves.toEqual({ ok: false, error: 'unavailable' })
  })
})

describe('shared theme loading in the import flow', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
  })
  afterEach((): void => { vi.unstubAllGlobals() })

  it('previews a fetched share without changing local themes until explicit confirmation, then preserves the old theme', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setFoundation('surfaces.page.light', '#010203')
    const oldThemeId: string = store.activeThemeId
    const oldThemeCount: number = store.themes.length
    const sharedTheme: ReturnType<typeof serializeCanonicalTheme> = serializeCanonicalTheme(store.theme)
    sharedTheme.foundations.surfaces.page.light = '#0a0b0c'
    sharedTheme.customCss = '.fi-btn { color: rgb(1, 2, 3); }'
    const fetchMock: ReturnType<typeof vi.fn> = vi.fn(async (): Promise<Response> =>
      jsonResponse({ publicId: shareId, expiresAt: '2026-12-21T00:00:00+00:00', theme: sharedTheme }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const model: ReturnType<typeof useThemeImport> = useThemeImport(store)
    await model.loadSharedTheme(shareId)

    expect(fetchMock).toHaveBeenCalledWith(`/api/shares/${shareId}`, expect.objectContaining({ method: 'GET' }))
    expect(model.state.open).toBe(true)
    expect(model.state.shared).toBe(true)
    expect(model.state.preview?.state.foundations.surfaces.page.light).toBe('#0a0b0c')
    expect(store.activeThemeId).toBe(oldThemeId)
    expect(store.themes).toHaveLength(oldThemeCount)
    expect(store.theme.foundations.surfaces.page.light).toBe('#010203')

    const result: Awaited<ReturnType<typeof model.confirm>> = await model.confirm()

    expect(result.ok).toBe(true)
    expect(store.themes).toHaveLength(oldThemeCount + 1)
    expect(store.themes.some((theme: { id: string }): boolean => theme.id === oldThemeId)).toBe(true)
    expect(store.theme.foundations.surfaces.page.light).toBe('#0a0b0c')
    expect(store.theme.customCss).toBe('.fi-btn { color: rgb(1, 2, 3); }')
  })

  it.each([
    ['not_found', 'not available'],
    ['expired', 'expired'],
    ['invalid_theme', 'could not be validated'],
    ['unavailable', 'could not be loaded'],
  ] as const)('shows a friendly invalid-load state without mutating local themes for %s', async (error: string, message: string): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const oldThemeId: string = store.activeThemeId
    const oldThemeCount: number = store.themes.length
    vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => jsonResponse({ error }, error === 'not_found' ? 404 : error === 'expired' ? 410 : error === 'invalid_theme' ? 422 : 503)))
    const model: ReturnType<typeof useThemeImport> = useThemeImport(store)

    await model.loadSharedTheme(error === 'invalid_theme' || error === 'expired' ? shareId : shareId)

    expect(model.state.open).toBe(true)
    expect(model.state.shared).toBe(true)
    expect(model.state.preview).toBeNull()
    expect(model.state.error).toContain(message)
    expect(store.activeThemeId).toBe(oldThemeId)
    expect(store.themes).toHaveLength(oldThemeCount)
  })
})
