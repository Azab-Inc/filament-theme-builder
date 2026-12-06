import { afterEach, describe, expect, it, vi, type Mock } from 'vitest'
import { createThemeRelayClient } from '@/composables/use-theme-relay'
import type { ThemePairing } from '@/models/theme-import-pairing.model'

const pairing = (): ThemePairing => ({ pairingId: 'p-1', tabKey: new Uint8Array(32).fill(7), sessionId: 's-1', expiresAt: Date.now() + 60_000 })
const bootstrap = { version: 1, origin: location.origin, host: location.host, csrfToken: 'csrf', enabled: true }
const fetchReply = async (input: RequestInfo | URL) => {
  const url = String(input)
  if (url.includes('/bootstrap')) return Response.json(bootstrap)
  if (url.endsWith('/disconnect')) return Response.json({ version: 1, status: 'disconnected' })
  if (url.endsWith('/heartbeat')) return Response.json({ version: 1, status: 'alive' })
  return Response.json({ version: 1, operations: [] })
}
afterEach(() => vi.useRealTimers())

describe('browser relay lifecycle', () => {
  it('stops polling and heartbeat when disconnected', async () => {
    vi.useFakeTimers(); const fetcher = vi.fn(fetchReply); const relay = createThemeRelayClient(pairing(), fetcher)
    const stop = relay.start(() => undefined); await relay.disconnect(); const count = fetcher.mock.calls.length
    await vi.advanceTimersByTimeAsync(30_000); stop()
    expect(fetcher).toHaveBeenCalledTimes(count)
  })

  it('polls every three seconds and heartbeats every fifteen seconds, not before', async () => {
    vi.useFakeTimers(); const calls: string[] = []
    const fetcher = vi.fn(async (input: RequestInfo | URL) => { calls.push(String(input)); return fetchReply(input) })
    const relay = createThemeRelayClient(pairing(), fetcher); const stop = relay.start(() => undefined)
    for (let index = 0; index < 20; index += 1) await Promise.resolve()
    const count: (suffix: string) => number = (suffix: string): number => calls.filter((url: string): boolean => url.endsWith(suffix)).length
    expect(count('/poll')).toBe(1); expect(count('/heartbeat')).toBe(1)
    await vi.advanceTimersByTimeAsync(2_999); expect(count('/poll')).toBe(1); expect(count('/heartbeat')).toBe(1)
    await vi.advanceTimersByTimeAsync(1); expect(count('/poll')).toBe(2); expect(count('/heartbeat')).toBe(1)
    await vi.advanceTimersByTimeAsync(11_999); expect(count('/poll')).toBe(5); expect(count('/heartbeat')).toBe(1)
    await vi.advanceTimersByTimeAsync(1); expect(count('/heartbeat')).toBe(2); stop()
  })

  it('best-effort disconnects on pagehide', async () => {
    const calls: string[] = []; const fetcher = vi.fn(async (input: RequestInfo | URL) => { calls.push(String(input)); return fetchReply(input) })
    const relay = createThemeRelayClient(pairing(), fetcher); relay.start(() => undefined); window.dispatchEvent(new Event('pagehide'))
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(calls).toContain('/local-theme/relay/sessions/disconnect')
    await relay.disconnect().catch(() => undefined)
  })

  it('caps persistent transient failures and stops scheduling further requests', async (): Promise<void> => {
    vi.useFakeTimers()
    const fetcherMock: Mock<(input: RequestInfo | URL) => Promise<Response>> = vi.fn(async (input: RequestInfo | URL): Promise<Response> => String(input).includes('/bootstrap') ? Response.json(bootstrap) : new Response('{"error":"rate_limited"}', { status: 429 }))
    const fetcher: (input: RequestInfo | URL) => Promise<Response> = fetcherMock
    const errors: string[] = []
    const relay: ReturnType<typeof createThemeRelayClient> = createThemeRelayClient(pairing(), fetcher)
    relay.start((): void => undefined, (error: Error): void => { errors.push(error.message) })
    await vi.advanceTimersByTimeAsync(30_000)
    const calls: number = fetcherMock.mock.calls.length
    await vi.advanceTimersByTimeAsync(30_000)
    expect(errors).toEqual(['rate_limited', 'rate_limited', 'rate_limited', 'relay_retry_exhausted'])
    expect(fetcherMock.mock.calls.length).toBe(calls)
  })

  it('recovers from transient failures within the shared retry budget', async (): Promise<void> => {
    vi.useFakeTimers()
    let failures: number = 0
    const fetcher: (input: RequestInfo | URL) => Promise<Response> = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      if (String(input).includes('/bootstrap')) return Response.json(bootstrap)
      if (failures++ < 2) return new Response('{"error":"network"}', { status: 503 })
      return String(input).endsWith('/heartbeat') ? Response.json({ version: 1, status: 'alive' }) : Response.json({ version: 1, operations: [] })
    })
    const ready: () => void = vi.fn<() => void>((): void => undefined)
    const relay: ReturnType<typeof createThemeRelayClient> = createThemeRelayClient(pairing(), fetcher)
    relay.start(ready, (): void => undefined, ready)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(ready).toHaveBeenCalled()
  })

  it('does not spend retry rounds while the relay process is binding', async (): Promise<void> => {
    vi.useFakeTimers()
    let bound: boolean = false
    const fetcher: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      if (String(input).includes('/bootstrap')) return Response.json(bootstrap)
      if (!bound) return new Response('{"error":"process_unbound"}', { status: 503, headers: { 'X-FTB-Relay-Reason': 'process_unbound' } })
      return String(input).endsWith('/heartbeat') ? Response.json({ version: 1, status: 'alive' }) : Response.json({ version: 1, operations: [] })
    })
    const ready: () => void = vi.fn<() => void>((): void => undefined)
    const errors: string[] = []
    const relay: ReturnType<typeof createThemeRelayClient> = createThemeRelayClient(pairing(), fetcher)
    relay.start(ready, (error: Error): void => { errors.push(error.message) })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(errors).toEqual([])
    // At most half the 120-request/minute session budget in this 30-second window.
    expect(vi.mocked(fetcher).mock.calls.length).toBeLessThan(60)
    bound = true
    await vi.advanceTimersByTimeAsync(3_000)
    expect(errors).toEqual([])
    expect(ready).toHaveBeenCalled()
  })

  it('ends an unbound initial connection after five minutes without polling indefinitely', async (): Promise<void> => {
    vi.useFakeTimers()
    const fetcher: (input: RequestInfo | URL) => Promise<Response> = vi.fn(async (input: RequestInfo | URL): Promise<Response> => String(input).includes('/bootstrap') ? Response.json(bootstrap) : Response.json({ error: 'pairing_required' }, { status: 404, headers: { 'X-FTB-Relay-Reason': 'process_unbound' } }))
    const errors: string[] = []
    const pending: ThemePairing = { ...pairing(), expiresAt: Date.now() + 28_800_000 }
    createThemeRelayClient(pending, fetcher).start((): void => undefined, (error: Error): void => { errors.push(error.message) })
    await vi.advanceTimersByTimeAsync(301_000)
    expect(errors).toEqual(['pairing_expired'])
    const calls: number = vi.mocked(fetcher).mock.calls.length
    await vi.advanceTimersByTimeAsync(60_000)
    expect(vi.mocked(fetcher).mock.calls.length).toBe(calls)
  })
})
