import type { RelayBootstrapDto } from '@/dtos/theme-relay.dto'
import type { ThemePairing } from '@/models/theme-import-pairing.model'

type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
type RelayRequestOptions = { requireSession?: boolean; includeSessionId?: boolean; retryOnCsrfInvalid?: boolean }

export function createRelayRequest(pairing: ThemePairing, fetcher: Fetcher, now: () => number) {
  let cachedBootstrap: RelayBootstrapDto | null = null
  let bootstrapInFlight: Promise<RelayBootstrapDto> | null = null
  async function getBootstrap(): Promise<RelayBootstrapDto> {
    if (cachedBootstrap) return cachedBootstrap
    if (bootstrapInFlight) return bootstrapInFlight
    const pending: Promise<RelayBootstrapDto> = (async (): Promise<RelayBootstrapDto> => {
      const response: Response = await fetcher('/local-theme/relay/bootstrap', { credentials: 'same-origin' })
      const boot: RelayBootstrapDto = await response.json() as RelayBootstrapDto
      if (!response.ok || boot.version !== 1 || !boot.enabled || boot.origin !== location.origin || boot.host !== location.host) throw new Error('relay_unavailable')
      cachedBootstrap = boot
      return boot
    })()
    bootstrapInFlight = pending
    try { return await pending } catch (error) { cachedBootstrap = null; throw error } finally { if (bootstrapInFlight === pending) bootstrapInFlight = null }
  }
  return async function request<T>(path: string, body?: object, options: RelayRequestOptions = {}): Promise<T> {
    const requireSession = options.requireSession ?? true
    if (requireSession && (!pairing.sessionId || pairing.expiresAt === null || pairing.expiresAt <= now())) throw new Error('session_disconnected')
    const boot: RelayBootstrapDto = await getBootstrap()
    const headers = new Headers({ 'X-FTB-Tab-Key': toHex(pairing.tabKey), 'X-CSRF-TOKEN': boot.csrfToken })
    const init: RequestInit = { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', headers }
    if (body !== undefined) {
      headers.set('Content-Type', 'application/json')
      init.body = JSON.stringify({ ...body, version: 1, ...(options.includeSessionId ? { sessionId: pairing.sessionId } : {}) })
    }
    const response = await fetcher(path, init)
    const result = await response.json() as T & { error?: string }
    if (!response.ok) {
      const reason: string | null = response.headers.get('X-FTB-Relay-Reason')
      if (reason === 'session_disconnected' || reason === 'csrf_invalid') cachedBootstrap = null
      if (reason === 'csrf_invalid' && options.retryOnCsrfInvalid) return request<T>(path, body, { ...options, retryOnCsrfInvalid: false })
      // Mutations remain fail-closed; a new explicit confirmation obtains a fresh token.
      if (reason === 'csrf_invalid') throw new Error('csrf_invalid')
      throw new Error(reason === 'process_unbound' ? 'process_unbound' : result.error ?? 'relay_unavailable')
    }
    return result
  }
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}
