import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { handleRelayNotices } from '@/composables/use-theme-relay-operations'
import { useThemeStore } from '@/stores/theme'
import type { BrowserPayload, BrowserRelay } from '@/composables/use-theme-relay'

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
    expect(relay.publishExportResult).toHaveBeenCalledWith('b'.repeat(64), expect.stringContaining('"schemaVersion":10'))
    expect(store.themes).toHaveLength(count); expect(store.activeThemeId).toBe(active)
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
