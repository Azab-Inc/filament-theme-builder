import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { handleRelayNotices } from '@/composables/use-theme-relay-operations'
import { useThemeStore } from '@/stores/theme'
import type { BrowserPayload, BrowserRelay } from '@/composables/use-theme-relay'
import type { OperationNoticeDto } from '@/dtos/theme-relay.dto'

beforeEach((): void => { localStorage.clear(); setActivePinia(createPinia()) })

describe('relay read-only operation routing', (): void => {
  it('reads the latest active canonical state without flushing or changing storage', (): void => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore(); const activeId: string = store.activeThemeId
    store.setPrimaryColor('#0f766e')
    expect(store.getThemeState(activeId)?.colors.primary).toBe('#0f766e')
    expect(store.activeThemeId).toBe(activeId)
  })

  it('returns local metadata and canonical export without changing the theme collection', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore(); const count: number = store.themes.length; const active: string = store.activeThemeId
    const relay: BrowserRelay = relayStub()
    await handleRelayNotices([
      { operationId: 'a'.repeat(64), kind: 'list', status: 'pending' },
      { operationId: 'b'.repeat(64), kind: 'export', status: 'pending', themeId: active },
    ], relay, store, vi.fn<Parameters<typeof handleRelayNotices>[3]>())
    expect(relay.publishListResult).toHaveBeenCalledWith('a'.repeat(64), [{ id: active, name: 'Untitled', updatedAt: expect.any(Number), active: true }])
    expect(relay.publishExportResult).toHaveBeenCalledWith('b'.repeat(64), expect.stringContaining('"schemaVersion":10'), expect.any(Array))
    expect(store.themes).toHaveLength(count); expect(store.activeThemeId).toBe(active)
  })

  it('builds discovery from the browser registry rather than a transport allowlist', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const relay: BrowserRelay = relayStub({ operationId: 'd'.repeat(64), rawJson: '{"schemaVersion":1,"kind":"theme-discovery"}', bytes: new Uint8Array(), version: 1, filename: 'filament-theme-intent.json', proposedName: 'Discover', digest: 'e'.repeat(64), byteLength: 2 })
    await handleRelayNotices([{ operationId: 'd'.repeat(64), kind: 'export', status: 'pending', themeId: store.activeThemeId }], relay, store, vi.fn<Parameters<typeof handleRelayNotices>[3]>())
    expect(relay.publishExportResult).toHaveBeenCalledWith('d'.repeat(64), expect.stringContaining('browser-theme-registry'))
    expect(relay.acknowledgePayload).toHaveBeenCalledWith('d'.repeat(64), 'e'.repeat(64))
  })

  it('routes import notices to preview handoff without applying them', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore(); const payload: { operationId: string; rawJson: string; bytes: Uint8Array; version: 1; filename: string; proposedName: string; digest: string; byteLength: number } = { operationId: 'c'.repeat(64), rawJson: '{}', bytes: new Uint8Array(), version: 1, filename: 'x.json', proposedName: 'x', digest: 'd'.repeat(64), byteLength: 2 }
    const relay: BrowserRelay = relayStub(payload)
    const handoff: Parameters<typeof handleRelayNotices>[3] = vi.fn<Parameters<typeof handleRelayNotices>[3]>().mockResolvedValue(undefined)
    await handleRelayNotices([{ operationId: payload.operationId, kind: 'import', status: 'pending' }], relay, store, handoff)
    expect(handoff).toHaveBeenCalledWith(payload, relay)
    expect(store.themes).toHaveLength(1)
  })

  it('rejects a lock preview when browser preview handling throws instead of leaving it pending', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore(); const relay: BrowserRelay = relayStub()
    vi.mocked(relay.receivePayload).mockRejectedValue(new Error('preview_failed'))
    await handleRelayNotices([{ operationId: 'e'.repeat(64), kind: 'lock-preview', status: 'pending' }], relay, store, vi.fn<Parameters<typeof handleRelayNotices>[3]>())
    expect(relay.reject).toHaveBeenCalledWith('e'.repeat(64), 'invalid_theme')
  })

  it('returns an actionable integer-shade error for malformed palette reads', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const rawJson: string = JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'read', target: { kind: 'palette-shade', name: 'primary', shade: '500' } })
    const payload: BrowserPayload = { operationId: 'p'.repeat(64), rawJson, bytes: new TextEncoder().encode(rawJson), version: 1, filename: 'filament-theme-intent.json', proposedName: 'Read', digest: 'd'.repeat(64), byteLength: rawJson.length }
    const relay: BrowserRelay = relayStub(payload)
    await handleRelayNotices([{ operationId: payload.operationId, kind: 'export', status: 'pending', themeId: store.activeThemeId }], relay, store, vi.fn<Parameters<typeof handleRelayNotices>[3]>())
    expect(relay.reject).toHaveBeenCalledWith(payload.operationId, 'invalid_target', { field: 'target.shade', expected: expect.stringContaining('integer'), nextStep: expect.stringContaining('numeric shade') })
  })

  it('claims an operation before fetching its payload across concurrent notice polls', async (): Promise<void> => {
    const relay: BrowserRelay = {
      receivePayload: vi.fn(async (): Promise<BrowserPayload> => { await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 5) }); return { operationId: 'i'.repeat(64), version: 1, filename: 'theme.json', proposedName: 'Theme', byteLength: 2, digest: 'd'.repeat(64), rawJson: '{}', bytes: new Uint8Array([123, 125]) } }),
      acknowledgePayload: vi.fn(), submitPreview: vi.fn(), authorizeApply: vi.fn(), publishImportResult: vi.fn(), reject: vi.fn(), publishListResult: vi.fn(), publishExportResult: vi.fn(), publishLockResult: vi.fn(), poll: vi.fn(), heartbeat: vi.fn(), start: vi.fn(), disconnect: vi.fn(),
    } as unknown as BrowserRelay
    const handoff: Parameters<typeof handleRelayNotices>[3] = vi.fn<Parameters<typeof handleRelayNotices>[3]>().mockResolvedValue(undefined)
    const handling: Set<string> = new Set<string>()
    const notice: OperationNoticeDto = { operationId: 'i'.repeat(64), kind: 'import', status: 'pending' }
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    await Promise.all([handleRelayNotices([notice], relay, store, handoff, handling), handleRelayNotices([notice], relay, store, handoff, handling)])
    expect(relay.receivePayload).toHaveBeenCalledTimes(1)
    expect(handoff).toHaveBeenCalledTimes(1)
  })
})

function relayStub(payload?: BrowserPayload): BrowserRelay {
  const defaultPayload: BrowserPayload = payload ?? { operationId: 'c'.repeat(64), rawJson: '{}', bytes: new Uint8Array(), version: 1, filename: 'x.json', proposedName: 'x', digest: 'd'.repeat(64), byteLength: 2 }
  return {
    poll: vi.fn<BrowserRelay['poll']>(),
    heartbeat: vi.fn<BrowserRelay['heartbeat']>(),
    receivePayload: vi.fn<BrowserRelay['receivePayload']>().mockResolvedValue(defaultPayload),
    acknowledgePayload: vi.fn<BrowserRelay['acknowledgePayload']>(),
    submitPreview: vi.fn<BrowserRelay['submitPreview']>(),
    authorizeApply: vi.fn<BrowserRelay['authorizeApply']>(),
    publishImportResult: vi.fn<BrowserRelay['publishImportResult']>(),
    reject: vi.fn<BrowserRelay['reject']>().mockResolvedValue(undefined),
    publishListResult: vi.fn<BrowserRelay['publishListResult']>(),
    publishExportResult: vi.fn<BrowserRelay['publishExportResult']>(),
    publishLockResult: vi.fn<BrowserRelay['publishLockResult']>(),
    start: vi.fn<BrowserRelay['start']>(),
    disconnect: vi.fn<BrowserRelay['disconnect']>(),
  }
}
