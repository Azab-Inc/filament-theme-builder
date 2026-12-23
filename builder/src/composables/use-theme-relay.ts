import type { ApplyGrantDto, ImportPreviewDto, OperationNoticeDto, RelayPayloadDto } from '@/dtos/theme-relay.dto'
import type { ThemePairing } from '@/models/theme-import-pairing.model'
import { createRelayRequest } from '@/composables/use-theme-relay-request'
import { MAX_THEME_IMPORT_BYTES } from '@/models/theme-import.model'
import { digestBytes } from '@/utils/theme-import-bytes'
import { isRelayOperationNotice } from '@/utils/theme-relay-validation'
import type { VerifiedApplyGrant } from '@/models/theme-relay-apply.model'
import type { ThemeMutationResult } from '@/models/theme-mutation-result.model'

type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
export const INITIAL_CLIENT_WAIT_MS: number = 300_000
export type BrowserPayload = Omit<RelayPayloadDto, 'payload'> & { rawJson: string; bytes: Uint8Array }
export type BrowserRelay = ReturnType<typeof createThemeRelayClient>

export function createThemeRelayClient(pairing: ThemePairing, fetcher: Fetcher = fetch, now: () => number = Date.now): {
  poll: () => Promise<OperationNoticeDto[]>
  heartbeat: () => Promise<void>
  receivePayload: (id: string) => Promise<BrowserPayload>
  acknowledgePayload: (id: string, digest: string) => Promise<void>
  submitPreview: (id: string, preview: ImportPreviewDto) => Promise<void>
  authorizeApply: (id: string, digest: string, revision: number, displayName: string, candidateDigest?: string) => Promise<VerifiedApplyGrant>
  publishImportResult: (id: string, grantId: string, recordId: string, digest: string, mutationResult?: ThemeMutationResult) => Promise<void>
  reject: (id: string, errorCategory: string, details?: { field?: string; expected?: string | string[]; nextStep?: string }) => Promise<void>
  publishListResult: (id: string, themes: Array<{ id: string; name: string; updatedAt: number; active: boolean }>) => Promise<void>
  publishExportResult: (id: string, json: string, borderRead?: unknown) => Promise<void>
  publishLockResult: (id: string, resultPayload: unknown) => Promise<void>
  start: (onNotice: (notices: OperationNoticeDto[]) => void, onError?: (error: Error) => void, onReady?: () => void) => () => void
  disconnect: () => Promise<void>
} {
  const request: ReturnType<typeof createRelayRequest> = createRelayRequest(pairing, fetcher, now)
  let stopLoop: (() => void) | null = null
  async function poll(): Promise<OperationNoticeDto[]> {
    const result: { version: 1; operations: OperationNoticeDto[] } = await request<{ version: 1; operations: OperationNoticeDto[] }>('/local-theme/relay/sessions/poll', {}, { includeSessionId: true, retryOnCsrfInvalid: true })
    if (result.version !== 1 || !Array.isArray(result.operations) || result.operations.some((notice: OperationNoticeDto): boolean => !isRelayOperationNotice(notice))) throw new Error('invalid_request')
    return result.operations
  }
  async function heartbeat(): Promise<void> {
    const result: { version: 1; status: string } = await request<{ version: 1; status: string }>('/local-theme/relay/sessions/heartbeat', {}, { includeSessionId: true, retryOnCsrfInvalid: true })
    if (result.version !== 1 || result.status !== 'alive') throw new Error('session_disconnected')
  }
  async function receivePayload(id: string): Promise<BrowserPayload> {
    const payload: RelayPayloadDto = await request<RelayPayloadDto>(`/local-theme/relay/operations/${id}/payload`)
    if (typeof payload.payload !== 'string' || typeof payload.filename !== 'string' || !payload.filename.trim()
      || typeof payload.proposedName !== 'string' || !payload.proposedName.trim() || !Number.isSafeInteger(payload.byteLength)) throw new Error('invalid_payload')
    const bytes: Uint8Array = new TextEncoder().encode(payload.payload)
    if (payload.version !== 1 || payload.operationId !== id || payload.byteLength !== bytes.byteLength || bytes.byteLength > MAX_THEME_IMPORT_BYTES
      || !/^[a-f0-9]{64}$/.test(payload.digest) || await digestBytes(bytes) !== payload.digest) throw new Error('payload_digest_mismatch')
    return { ...payload, rawJson: payload.payload, bytes }
  }
  async function acknowledgePayload(id: string, digest: string): Promise<void> {
    const result: { version: 1; status: string } = await request<{ version: 1; status: string }>(`/local-theme/relay/operations/${id}/receipt`, { digest, received: true })
    if (result.version !== 1 || result.status !== 'received') throw new Error('payload_receipt_failed')
  }
  async function submitPreview(id: string, preview: ImportPreviewDto): Promise<void> {
    const result: { version: 1; status: string } = await request<{ version: 1; status: string }>(`/local-theme/relay/operations/${id}/preview`, { preview })
    if (result.version !== 1 || result.status !== 'pending') throw new Error('preview_rejected')
  }
  async function authorizeApply(id: string, digest: string, revision: number, displayName: string, candidateDigest?: string): Promise<VerifiedApplyGrant> {
    const grant: ApplyGrantDto = await request<ApplyGrantDto>(`/local-theme/relay/operations/${encodeURIComponent(id)}/authorize-apply`, { digest, revision, displayName, ...(candidateDigest ? { candidateDigest } : {}) })
    const nowSeconds: number = Math.floor(now() / 1_000)
    if (grant.version !== 1 || grant.status !== 'pending' || !/^[a-f0-9]{64}$/.test(grant.grantId)
      || !Number.isSafeInteger(grant.grantExpiresAt) || grant.grantExpiresAt <= nowSeconds || grant.grantExpiresAt > nowSeconds + 5) {
      throw new Error('confirmation_expired')
    }
    return { ...grant, grantExpiresAt: grant.grantExpiresAt * 1_000, operationId: id, digest, revision, displayName }
  }
  async function publishImportResult(id: string, grantId: string, recordId: string, digest: string, mutationResult?: ThemeMutationResult): Promise<void> {
    const result: { version: 1; status: string } = await request<{ version: 1; status: string }>(`/local-theme/relay/operations/${id}/result`, { grantId, recordId, digest, ...(mutationResult ? { mutationResult } : {}) })
    if (result.version !== 1 || result.status !== 'approved') throw new Error('import_result_unacknowledged')
  }
  async function reject(id: string, errorCategory: string, details?: { field?: string; expected?: string | string[]; nextStep?: string }): Promise<void> {
    const result: { version: 1; status: string } = await request<{ version: 1; status: string }>(`/local-theme/relay/operations/${id}/result`, { errorCategory, ...(details ? { errorDetails: details } : {}) })
    if (result.version !== 1 || result.status !== 'rejected') throw new Error('operation_rejection_failed')
  }
  async function publishListResult(id: string, themes: Array<{ id: string; name: string; updatedAt: number; active: boolean }>): Promise<void> {
    const result: { version: 1; status: string } = await request<{ version: 1; status: string }>(`/local-theme/relay/operations/${id}/result`, { themes })
    if (result.version !== 1 || result.status !== 'approved') throw new Error('operation_result_unacknowledged')
  }
  async function publishExportResult(id: string, json: string, borderRead?: unknown): Promise<void> {
    let schemaVersion: number
    try {
      const parsed: unknown = JSON.parse(json)
      schemaVersion = typeof parsed === 'object' && parsed !== null && 'schemaVersion' in parsed && typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 0
    } catch { schemaVersion = 0 }
    if (![4, 5, 6, 7, 8, 9, 10, 11].includes(schemaVersion)) throw new Error('invalid_export_schema')
    const result: { version: 1; status: string } = await request<{ version: 1; status: string }>(`/local-theme/relay/operations/${id}/result`, { filename: 'filament-theme.json', schemaVersion, json, ...(borderRead === undefined ? {} : { borderRead }) })
    if (result.version !== 1 || result.status !== 'approved') throw new Error('operation_result_unacknowledged')
  }
  async function publishLockResult(id: string, resultPayload: unknown): Promise<void> {
    const result: { version: 1; status: string } = await request<{ version: 1; status: string }>(`/local-theme/relay/operations/${id}/result`, { result: resultPayload })
    if (result.version !== 1 || result.status !== 'approved') throw new Error('lock_result_unacknowledged')
  }
  function start(onNotice: (notices: OperationNoticeDto[]) => void, onError: (error: Error) => void = (): void => undefined, onReady: () => void = (): void => undefined): () => void {
    stopLoop?.()
    stopLoop = startRelayLoop(poll, heartbeat, onNotice, onError, onReady, (): Promise<unknown> => request('/local-theme/relay/sessions/disconnect', {}, { includeSessionId: true }), Math.min(pairing.expiresAt ?? now(), now() + INITIAL_CLIENT_WAIT_MS))
    return stopLoop
  }
  async function disconnect(): Promise<void> {
    stopLoop?.(); stopLoop = null
    const result: { version: 1; status: string } = await request<{ version: 1; status: string }>('/local-theme/relay/sessions/disconnect', {}, { includeSessionId: true })
    if (result.version !== 1 || result.status !== 'disconnected') throw new Error('session_disconnect_failed')
    pairing.sessionId = null
  }
  return { poll, heartbeat, receivePayload, acknowledgePayload, submitPreview, authorizeApply, publishImportResult, reject,
    publishListResult, publishExportResult, publishLockResult, start, disconnect }
}

function startRelayLoop(poll: () => Promise<OperationNoticeDto[]>, heartbeat: () => Promise<void>, onNotice: (notices: OperationNoticeDto[]) => void, onError: (error: Error) => void, onReady: () => void, disconnect: () => Promise<unknown>, bindingExpiresAt: number): () => void {
  let stopped: boolean = false
  let pollRunning: boolean = false
  let heartbeatRunning: boolean = false
  let retryTimer: number | null = null
  let retryRounds: number = 0
  let pollReady: boolean = false
  let heartbeatReady: boolean = false
  let nextRetryAt: number = 0
  let retryScheduled: boolean = false
  let connected: boolean = false
  const runPoll: () => Promise<void> = async (): Promise<void> => {
    if (stopped || pollRunning || Date.now() < nextRetryAt) return
    pollRunning = true
    try { const notices: OperationNoticeDto[] = await poll(); if (!stopped) { pollReady = true; if (heartbeatReady) { connected = true; retryRounds = 0; nextRetryAt = 0; onReady() }; onNotice(notices) } }
    catch (error) { pollReady = false; handleError(error) } finally { pollRunning = false }
  }
  const runHeartbeat: () => Promise<void> = async (): Promise<void> => {
    if (stopped || heartbeatRunning || Date.now() < nextRetryAt) return
    heartbeatRunning = true
    try { await heartbeat(); if (!stopped) { heartbeatReady = true; if (pollReady) { connected = true; retryRounds = 0; nextRetryAt = 0; onReady() } } }
    catch (error) { heartbeatReady = false; handleError(error) } finally { heartbeatRunning = false }
  }
  const scheduleRetry: (binding?: boolean) => void = (binding: boolean = false): void => {
    if (retryTimer !== null) return
    const delay: number = binding ? 3_000 : Math.min(3_000, 500 * (2 ** Math.max(0, retryRounds - 1)))
    nextRetryAt = Date.now() + delay
    retryScheduled = true
    retryTimer = window.setTimeout((): void => { retryTimer = null; retryScheduled = false; void runPoll(); void runHeartbeat() }, delay)
  }
  function handleError(error: unknown): void {
    if (stopped) return
    const failure: Error = error instanceof Error ? error : new Error('relay_unavailable')
    if (['session_disconnected', 'pairing_required', 'pairing_expired'].includes(failure.message)) { onError(failure); stop(); return }
    if (failure.message === 'process_unbound') {
      if (!connected && Date.now() < bindingExpiresAt) { scheduleRetry(true); return }
      onError(new Error(connected ? 'session_disconnected' : 'pairing_expired')); stop(); return
    }
    const newRetryRound: boolean = !retryScheduled
    if (newRetryRound) retryRounds += 1
    if (retryRounds <= 3) { if (newRetryRound) onError(failure); scheduleRetry(); return }
    onError(new Error('relay_retry_exhausted')); stop()
  }
  // Polling every 3s keeps operations responsive. Heartbeats are independent
  // and run every 15s; steady state is 48 requests/minute including one
  // bootstrap request per poll/heartbeat call (20 poll + 4 heartbeat cycles).
  const pollTimer: number = window.setInterval((): void => { void runPoll() }, 3_000)
  const heartbeatTimer: number = window.setInterval((): void => { void runHeartbeat() }, 15_000)
  const pagehide: () => void = (): void => { stop(); void disconnect().catch((): undefined => undefined) }
  const stop: () => void = (): void => { if (!stopped) { stopped = true; window.clearInterval(pollTimer); window.clearInterval(heartbeatTimer); if (retryTimer !== null) window.clearTimeout(retryTimer); retryTimer = null; window.removeEventListener('pagehide', pagehide) } }
  window.addEventListener('pagehide', pagehide)
  void runPoll(); void runHeartbeat()
  return stop
}
