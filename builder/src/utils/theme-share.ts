import type { ThemeShareCreateResult } from '@/models/theme-share-create-result.model'
import type { ThemeShareError } from '@/models/theme-share-error.model'
import type { ThemeShareFetchResult } from '@/models/theme-share-fetch-result.model'

const SHARE_ID: RegExp = /^[a-f0-9]{32}$/

export function shareIdFromPath(pathname: string): string | null {
  const match: RegExpExecArray | null = /^\/theme\/([a-f0-9]{32})\/?$/.exec(pathname)
  return match ? match[1]! : null
}

export function shareUrl(origin: string, publicId: string): string {
  return `${origin.replace(/\/+$/, '')}/theme/${publicId}`
}

export function shareLoadErrorMessage(error: ThemeShareError): string {
  if (error === 'expired') return 'This shared theme link has expired. Start a new theme to continue.'
  if (error === 'invalid_theme') {
    return 'This shared theme could not be validated. Start a new theme to continue.'
  }
  if (error === 'unavailable') {
    return 'This shared theme could not be loaded. Try again or start a new theme.'
  }
  return 'This shared theme link is not available. Start a new theme to continue.'
}

export async function createThemeShare(
  theme: Record<string, unknown>,
  fetcher: typeof fetch = fetch,
): Promise<ThemeShareCreateResult> {
  let response: Response
  try {
    response = await fetcher('/api/shares', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme }),
    })
  } catch {
    return { ok: false, error: 'unavailable' }
  }

  if (response.status === 422) return { ok: false, error: 'invalid_theme' }
  if (!response.ok) return { ok: false, error: 'unavailable' }

  try {
    const body: unknown = await response.json()
    if (!isRecord(body)) return { ok: false, error: 'unavailable' }
    const { publicId, path, expiresAt }: Record<string, unknown> = body
    if (typeof publicId !== 'string' || !SHARE_ID.test(publicId)) {
      return { ok: false, error: 'unavailable' }
    }
    if (typeof path !== 'string' || path !== `/theme/${publicId}` || typeof expiresAt !== 'string') {
      return { ok: false, error: 'unavailable' }
    }
    return { ok: true, value: { publicId, path, expiresAt } }
  } catch {
    return { ok: false, error: 'unavailable' }
  }
}

export async function fetchThemeShare(
  publicId: string,
  fetcher: typeof fetch = fetch,
): Promise<ThemeShareFetchResult> {
  if (!SHARE_ID.test(publicId)) return { ok: false, error: 'invalid_link' }

  let response: Response
  try {
    response = await fetcher(`/api/shares/${publicId}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })
  } catch {
    return { ok: false, error: 'unavailable' }
  }

  if (response.status === 404) return { ok: false, error: 'not_found' }
  if (response.status === 410) return { ok: false, error: 'expired' }
  if (response.status === 422) return { ok: false, error: 'invalid_theme' }
  if (!response.ok) return { ok: false, error: 'unavailable' }

  try {
    const body: unknown = await response.json()
    if (!isRecord(body) || body.publicId !== publicId || !isRecord(body.theme) || typeof body.expiresAt !== 'string') {
      return { ok: false, error: 'unavailable' }
    }
    return {
      ok: true,
      value: { publicId, expiresAt: body.expiresAt, theme: body.theme },
    }
  } catch {
    return { ok: false, error: 'unavailable' }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
