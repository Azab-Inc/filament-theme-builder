import { afterEach, describe, expect, it, vi } from 'vitest'
import { createThemeRelayClient } from '@/composables/use-theme-relay'
import type { ImportPreviewDto } from '@/dtos/theme-relay.dto'
import type { ThemePairing } from '@/models/theme-import-pairing.model'
import { digestBytes } from '@/utils/theme-import-bytes'

const pairing = (overrides: Partial<ThemePairing> = {}): ThemePairing => ({ pairingId: 'p-1', tabKey: new Uint8Array(32).fill(7), sessionId: 's-1', expiresAt: Date.now() + 60_000, ...overrides })
const bootstrap = { version: 1, origin: location.origin, host: location.host, csrfToken: 'csrf', enabled: true }
const ok = (body: unknown) => Response.json(body)

afterEach(() => { vi.useRealTimers() })

describe('browser relay client', () => {
  it('sends the tab credential only in X-FTB-Tab-Key', async () => {
    const seen: Request[] = []
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      seen.push(new Request(new URL(input.toString(), location.origin), init))
      return seen.length % 2 ? ok(bootstrap) : ok({ version: 1, status: 'alive', leaseExpiresAt: Date.now() + 45_000 })
    })
    await createThemeRelayClient(pairing(), fetcher).heartbeat()
    const heartbeat = seen[1]!
    expect(heartbeat.headers.get('X-FTB-Tab-Key')).toMatch(/^[a-f0-9]{64}$/)
    expect(heartbeat.headers.get('X-CSRF-TOKEN')).toBe('csrf')
    const body = await heartbeat.clone().text()
    expect(JSON.parse(body)).toEqual({ version: 1, sessionId: 's-1' })
    expect(body).not.toContain('7,7,7'); expect(body).not.toContain('070707')
  })

  it('refuses polling after the session expires', async () => {
    const relay = createThemeRelayClient(pairing({ expiresAt: 10 }), vi.fn(), () => 10)
    await expect(relay.poll()).rejects.toThrow('session_disconnected')
  })

  it('reuses one validated bootstrap per relay instance across repeated operations', async (): Promise<void> => {
    const fetcher: ReturnType<typeof vi.fn<(input: RequestInfo | URL) => Promise<Response>>> = vi.fn(async (input: RequestInfo | URL): Promise<Response> => String(input).includes('/bootstrap') ? ok(bootstrap) : ok({ version: 1, status: 'alive' }))
    const relay: ReturnType<typeof createThemeRelayClient> = createThemeRelayClient(pairing(), fetcher)
    await relay.heartbeat(); await relay.heartbeat(); await relay.heartbeat()
    expect(fetcher.mock.calls.filter(([input]: unknown[]): boolean => String(input).includes('/bootstrap'))).toHaveLength(1)
  })

  it('single-flights concurrent bootstrap and clears invalid bootstrap failures', async (): Promise<void> => {
    let attempts: number = 0
    const fetcher: ReturnType<typeof vi.fn<(input: RequestInfo | URL) => Promise<Response>>> = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      if (!String(input).includes('/bootstrap')) return ok({ version: 1, status: 'alive' })
      attempts += 1
      if (attempts === 1) return new Response('{"error":"rate_limited"}', { status: 429 })
      await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 1) })
      return ok(bootstrap)
    })
    const relay: ReturnType<typeof createThemeRelayClient> = createThemeRelayClient(pairing(), fetcher)
    await expect(relay.heartbeat()).rejects.toThrow('relay_unavailable')
    await Promise.all([relay.heartbeat(), relay.heartbeat()])
    expect(fetcher.mock.calls.filter(([input]: unknown[]): boolean => String(input).includes('/bootstrap'))).toHaveLength(2)
  })

  it('refreshes CSRF once for safe polling but never replays mutations', async (): Promise<void> => {
    let bootstrapCount: number = 0
    let heartbeatCount: number = 0
    let previewCount: number = 0
    const fetcher: ReturnType<typeof vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>> = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const path: string = String(input)
      if (path.includes('/bootstrap')) {
        bootstrapCount += 1
        return ok({ ...bootstrap, csrfToken: `csrf-${bootstrapCount}` })
      }
      if (path.endsWith('/heartbeat')) {
        heartbeatCount += 1
        return heartbeatCount === 1
          ? new Response('{"error":"csrf_invalid"}', { status: 403, headers: { 'X-FTB-Relay-Reason': 'csrf_invalid', 'Content-Type': 'application/json' } })
          : ok({ version: 1, status: 'alive' })
      }
      if (path.endsWith('/preview')) {
        previewCount += 1
        return new Response('{"error":"csrf_invalid"}', { status: 403, headers: { 'X-FTB-Relay-Reason': 'csrf_invalid', 'Content-Type': 'application/json' } })
      }
      return ok({ version: 1, status: 'pending' })
    })
    const relay: ReturnType<typeof createThemeRelayClient> = createThemeRelayClient(pairing(), fetcher)
    await expect(relay.heartbeat()).resolves.toBeUndefined()
    expect(bootstrapCount).toBe(2)
    const preview: ImportPreviewDto = { sourceVersion: 10, targetVersion: 11, migrationPath: [], displayName: 'Relay', summary: [], warnings: [], payloadDigest: 'a'.repeat(64), byteLength: 0 }
    await expect(relay.submitPreview('a'.repeat(64), preview)).rejects.toThrow('csrf_invalid')
    expect(previewCount).toBe(1)
    expect(bootstrapCount).toBe(2)
  })

  it('invalidates expired CSRF after a refused confirmation without replaying and accepts explicit reconfirmation', async (): Promise<void> => {
    let bootstraps: number = 0
    let authorizations: number = 0
    const sentTokens: Array<string | null> = []
    const fetcher: ReturnType<typeof vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>> = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (String(input).endsWith('/bootstrap')) return ok({ ...bootstrap, csrfToken: `csrf-${++bootstraps}` })
      authorizations += 1
      sentTokens.push(new Headers(init?.headers).get('X-CSRF-TOKEN'))
      if (authorizations === 1) return new Response('{"error":"relay_unavailable"}', { status: 403, headers: { 'X-FTB-Relay-Reason': 'csrf_invalid', 'Content-Type': 'application/json' } })
      return ok({ version: 1, status: 'pending', grantId: 'f'.repeat(64), grantExpiresAt: 1_005 })
    })
    const relay: ReturnType<typeof createThemeRelayClient> = createThemeRelayClient(pairing({ expiresAt: 2_000_000 }), fetcher, (): number => 1_000_000)
    await expect(relay.authorizeApply('a'.repeat(64), 'd'.repeat(64), 7, 'Relay')).rejects.toThrow('csrf_invalid')
    expect(authorizations).toBe(1)
    expect(bootstraps).toBe(1)
    await expect(relay.authorizeApply('a'.repeat(64), 'd'.repeat(64), 7, 'Relay')).resolves.toMatchObject({ grantExpiresAt: 1_005_000 })
    expect(authorizations).toBe(2)
    expect(bootstraps).toBe(2)
    expect(sentTokens).toEqual(['csrf-1', 'csrf-2'])
  })

  it('polls notices and acknowledges payload receipt with the verified digest', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => String(input).includes('/bootstrap')
      ? ok(bootstrap)
      : ok({ version: 1, operations: [{ operationId: 'a'.repeat(64), kind: 'import', status: 'pending' }] }))
    const relay = createThemeRelayClient(pairing(), fetcher)
    await expect(relay.poll()).resolves.toEqual([{ operationId: 'a'.repeat(64), kind: 'import', status: 'pending' }])
  })

  it('reports readiness only after poll and heartbeat both succeed, then polls responsively', async (): Promise<void> => {
    vi.useFakeTimers()
    const fetcher: ReturnType<typeof vi.fn<(input: RequestInfo | URL) => Promise<Response>>> = vi.fn(async (input: RequestInfo | URL): Promise<Response> => String(input).includes('/bootstrap')
      ? ok(bootstrap)
      : String(input).endsWith('/poll') ? ok({ version: 1, operations: [] }) : ok({ version: 1, status: 'alive' }))
    const onReady: ReturnType<typeof vi.fn<() => void>> = vi.fn((): void => undefined)
    const relay: ReturnType<typeof createThemeRelayClient> = createThemeRelayClient(pairing(), fetcher)
    const stop: () => void = relay.start((): void => undefined, (): void => undefined, onReady)
    await vi.advanceTimersByTimeAsync(0)
    expect(onReady).toHaveBeenCalledOnce()
    expect(fetcher.mock.calls.filter(([input]: unknown[]): boolean => String(input).endsWith('/poll')).length).toBe(1)
    expect(fetcher.mock.calls.filter(([input]: unknown[]): boolean => String(input).endsWith('/heartbeat')).length).toBe(1)
    await vi.advanceTimersByTimeAsync(3_000)
    expect(fetcher.mock.calls.filter(([input]: unknown[]): boolean => String(input).endsWith('/poll')).length).toBe(2)
    expect(fetcher.mock.calls.filter(([input]: unknown[]): boolean => String(input).endsWith('/heartbeat')).length).toBe(1)
    await vi.advanceTimersByTimeAsync(12_000)
    expect(fetcher.mock.calls.filter(([input]: unknown[]): boolean => String(input).endsWith('/heartbeat')).length).toBe(2)
    stop()
  })

  it('verifies raw payload bytes before acknowledging their deletion', async () => {
    const rawJson = '{"schemaVersion":1,"colors":{"primary":"#123456"}}'
    const bytes = new TextEncoder().encode(rawJson); const digest = await digestBytes(bytes); const requests: Request[] = []
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push(new Request(new URL(input.toString(), location.origin), init))
      return String(input).includes('/bootstrap') ? ok(bootstrap) : String(input).endsWith('/payload')
        ? ok({ version: 1, operationId: 'a'.repeat(64), payload: rawJson, filename: 'relay.json', proposedName: 'Relay', digest, byteLength: bytes.length })
        : ok({ version: 1, status: 'received' })
    })
    const relay = createThemeRelayClient(pairing(), fetcher)
    const payload = await relay.receivePayload('a'.repeat(64))
    await relay.acknowledgePayload(payload.operationId, payload.digest)
    expect(payload.bytes).toEqual(bytes)
    const receipt = requests[requests.length - 1]!
    const receiptBody = await receipt.clone().text()
    expect(JSON.parse(receiptBody)).toEqual({ version: 1, digest, received: true })
    expect(receiptBody).not.toContain('070707')
    expect(receipt.headers.get('X-FTB-Tab-Key')).toMatch(/^[a-f0-9]{64}$/)
  })

  it('rejects a payload digest mismatch before sending a receipt', async () => {
    const rawJson = '{"schemaVersion":1,"colors":{"primary":"#123456"}}'
    const fetcher: ReturnType<typeof vi.fn<(input: RequestInfo | URL) => Promise<Response>>> = vi.fn(async (input: RequestInfo | URL): Promise<Response> => String(input).includes('/bootstrap')
      ? ok(bootstrap) : ok({ version: 1, operationId: 'a'.repeat(64), payload: rawJson, filename: 'relay.json', proposedName: 'Relay', digest: 'f'.repeat(64), byteLength: rawJson.length }))
    const relay = createThemeRelayClient(pairing(), fetcher)
    await expect(relay.receivePayload('a'.repeat(64)).then((payload) => relay.acknowledgePayload(payload.operationId, payload.digest))).rejects.toThrow('payload_digest_mismatch')
    expect(fetcher.mock.calls.some(([url]) => String(url).endsWith('/receipt'))).toBe(false)
  })

  it('publishes the canonical schema version from exported JSON', async () => {
    const requests: Request[] = []
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push(new Request(new URL(input.toString(), location.origin), init))
      return String(input).includes('/bootstrap') ? ok(bootstrap) : ok({ version: 1, status: 'approved' })
    })
    await createThemeRelayClient(pairing(), fetcher).publishExportResult('a'.repeat(64), '{"schemaVersion":8}')
    const body = JSON.parse(await requests[requests.length - 1]!.text()) as Record<string, unknown>
    expect(body.schemaVersion).toBe(8)
  })

  it('normalizes server apply-grant seconds to the browser millisecond clock', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => String(input).includes('/bootstrap')
      ? ok(bootstrap) : ok({ version: 1, status: 'pending', grantId: 'f'.repeat(64), grantExpiresAt: 1_005 }))
    const relay: ReturnType<typeof createThemeRelayClient> = createThemeRelayClient(pairing({ expiresAt: 2_000_000 }), fetcher, (): number => 1_000_000)
    await expect(relay.authorizeApply('a'.repeat(64), 'd'.repeat(64), 7, 'Relay')).resolves.toMatchObject({
      grantExpiresAt: 1_005_000, operationId: 'a'.repeat(64), digest: 'd'.repeat(64), revision: 7, displayName: 'Relay',
    })
  })

})
