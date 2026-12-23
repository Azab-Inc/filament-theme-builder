import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { handleRelayNotices } from '@/composables/use-theme-relay-operations'
import { exportThemeCss } from '@/utils/theme-css-export'
import type { BrowserPayload, BrowserRelay } from '@/composables/use-theme-relay'

beforeEach((): void => { localStorage.clear(); sessionStorage.clear(); setActivePinia(createPinia()) })

describe('paired CSS export domain routing', (): void => {
  for (const syntax of ['vanilla', 'tailwind'] as const) for (const strategy of ['minimal', 'fully-explicit'] as const) it(`exports ${syntax}/${strategy} through the shared read-only exporter`, async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setOverride({ targetId: 'dashboard.chart', controlId: 'line-tension', scope: 'global', value: 0.25, darkValue: 0.75 })
    const before: string = JSON.stringify(store.theme)
    const payload: BrowserPayload = cssPayload({ schemaVersion: 1, kind: 'theme-css-export', syntax, strategy })
    const relay: BrowserRelay = stub(payload)
    await handleRelayNotices([{ operationId: payload.operationId, kind: 'export', status: 'pending', themeId: store.activeThemeId }], relay, store, vi.fn())
    expect(relay.reject).not.toHaveBeenCalled()
    expect(relay.acknowledgePayload).toHaveBeenCalledWith(payload.operationId, payload.digest)
    const json: string = vi.mocked(relay.publishExportResult).mock.calls[0]![1]
    const result: unknown = JSON.parse(json)
    expect(result).toEqual({ schemaVersion: 10, export: { themeId: store.activeThemeId, syntax, strategy, ...exportThemeCss(store.getThemeState(store.activeThemeId)!, { syntax, strategy }) } })
    expect(relay.authorizeApply).not.toHaveBeenCalled()
    expect(relay.publishImportResult).not.toHaveBeenCalled()
    expect(JSON.stringify(store.theme)).toBe(before)
  })

  it('rejects malformed CSS queries instead of falling back to canonical JSON', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const payload: BrowserPayload = cssPayload({ schemaVersion: 1, kind: 'theme-css-export', syntax: 'scss', strategy: 'minimal' })
    const relay: BrowserRelay = stub(payload)
    await handleRelayNotices([{ operationId: payload.operationId, kind: 'export', status: 'pending', themeId: store.activeThemeId }], relay, store, vi.fn())
    expect(relay.reject).toHaveBeenCalledWith(payload.operationId, 'invalid_target', expect.any(Object))
    expect(relay.publishExportResult).not.toHaveBeenCalled()
  })

  it('rejects unavailable theme IDs without exporting the active draft', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const payload: BrowserPayload = cssPayload({ schemaVersion: 1, kind: 'theme-css-export', syntax: 'tailwind', strategy: 'minimal' })
    const relay: BrowserRelay = stub(payload)
    await handleRelayNotices([{ operationId: payload.operationId, kind: 'export', status: 'pending', themeId: 'not-this-theme' }], relay, store, vi.fn())
    expect(relay.reject).toHaveBeenCalledWith(payload.operationId, 'theme_unavailable')
    expect(relay.publishExportResult).not.toHaveBeenCalled()
  })
})

function cssPayload(input: unknown): BrowserPayload {
  const rawJson: string = JSON.stringify(input)
  return { operationId: 'e'.repeat(64), rawJson, bytes: new TextEncoder().encode(rawJson), version: 1, filename: 'filament-theme-intent.json', proposedName: 'CSS export', digest: 'd'.repeat(64), byteLength: rawJson.length }
}

function stub(payload: BrowserPayload): BrowserRelay {
  return { poll: vi.fn(), heartbeat: vi.fn(), receivePayload: vi.fn<BrowserRelay['receivePayload']>().mockResolvedValue(payload), acknowledgePayload: vi.fn(), submitPreview: vi.fn(), authorizeApply: vi.fn(), publishImportResult: vi.fn(), reject: vi.fn<BrowserRelay['reject']>().mockResolvedValue(undefined), publishListResult: vi.fn(), publishExportResult: vi.fn(), publishLockResult: vi.fn(), start: vi.fn(), disconnect: vi.fn() }
}
