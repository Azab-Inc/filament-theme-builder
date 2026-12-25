import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { useThemeHandoffExportRead } from '@/composables/use-theme-handoff-export-read'
import { handleRelayNotices } from '@/composables/use-theme-relay-operations'
import { parseThemeHandoffExportRequest } from '@/utils/theme-handoff-export-validation'
import { exportPanelProviderSnippetPhp } from '@/utils/panel-provider-snippet'
import { exportPanelProviderCompleteExamplePhp } from '@/utils/panel-provider-example'
import { exportThemeInstallationGuidance } from '@/utils/theme-installation-guidance'
import {
  THEME_INSTALLATION_GUIDANCE_FILENAME,
  THEME_PANEL_PROVIDER_EXAMPLE_FILENAME,
  THEME_PANEL_PROVIDER_SNIPPET_FILENAME,
} from '@/utils/theme-export-handoff-constants'
import type { BrowserPayload, BrowserRelay } from '@/composables/use-theme-relay'
import type { ThemeHandoffExportRequest } from '@/models/theme-handoff-export-request.model'
import type { ThemeHandoffExportOutput } from '@/models/theme-handoff-export-output.model'

beforeEach((): void => { localStorage.clear(); sessionStorage.clear(); setActivePinia(createPinia()) })

describe('theme handoff export request validation', (): void => {
  it('accepts exact snippet, complete-example, and guidance requests', (): void => {
    expect(parseThemeHandoffExportRequest(JSON.stringify({ schemaVersion: 1, kind: 'theme-handoff-export', output: 'snippet' }))).toEqual({
      output: 'snippet', options: { syntax: 'vanilla', strategy: 'minimal' },
    })
    expect(parseThemeHandoffExportRequest(JSON.stringify({ schemaVersion: 1, kind: 'theme-handoff-export', output: 'complete-example' }))).toEqual({
      output: 'complete-example', options: { syntax: 'vanilla', strategy: 'minimal' },
    })
    expect(parseThemeHandoffExportRequest(JSON.stringify({ schemaVersion: 1, kind: 'theme-handoff-export', output: 'guidance', syntax: 'tailwind', strategy: 'fully-explicit' }))).toEqual({
      output: 'guidance', options: { syntax: 'tailwind', strategy: 'fully-explicit' },
    })
  })

  it('rejects malformed, unexpected, or oversized handoff requests', (): void => {
    for (const invalid of [
      { schemaVersion: 1, kind: 'theme-handoff-export', output: 'unknown' },
      { schemaVersion: 1, kind: 'theme-handoff-export', output: 'snippet', strategy: 'minimal' },
      { schemaVersion: 1, kind: 'theme-handoff-export', output: 'complete-example', syntax: 'vanilla' },
      { schemaVersion: 1, kind: 'theme-handoff-export', output: 'guidance', syntax: 'scss' },
      { schemaVersion: 1, kind: 'theme-handoff-export', output: 'guidance', strategy: 'other' },
      { schemaVersion: 1, kind: 'theme-handoff-export', output: 'guidance', extra: true },
      { schemaVersion: 2, kind: 'theme-handoff-export', output: 'snippet' },
      { schemaVersion: 1, kind: 'theme-css-export', output: 'snippet' },
    ]) expect(parseThemeHandoffExportRequest(JSON.stringify(invalid))).toBeNull()
    expect(parseThemeHandoffExportRequest(`{"pad":"${'x'.repeat(1_048_577)}"}`)).toBeNull()
    expect(parseThemeHandoffExportRequest('not json')).toBeNull()
  })
})

describe('paired handoff export read routing', (): void => {
  it('publishes snippet, complete example, and guidance from the requesting draft without mutations', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setBrandingSetting('appName', 'Acme Admin')
    store.setBrandingSetting('topNavigation', false)
    const before: string = JSON.stringify(store.theme)
    for (const output of ['snippet', 'complete-example', 'guidance'] as const) {
      const payload: BrowserPayload = handoffPayload({ schemaVersion: 1, kind: 'theme-handoff-export', output })
      const relay: BrowserRelay = stub(payload)
      await handleRelayNotices([notice(payload, store.activeThemeId)], relay, store, vi.fn())
      expect(relay.reject).not.toHaveBeenCalled()
      expect(relay.acknowledgePayload).toHaveBeenCalledWith(payload.operationId, payload.digest)
      const json: string = vi.mocked(relay.publishExportResult).mock.calls[0]![1]
      const state: ReturnType<typeof store.getThemeState> = store.getThemeState(store.activeThemeId)
      expect(JSON.parse(json)).toEqual(expectedResult(store.activeThemeId, output, { syntax: 'vanilla', strategy: 'minimal' }, state!))
    }
    expect(JSON.stringify(store.theme)).toBe(before)
  })

  it('passes the requested CSS syntax and strategy to installation guidance', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const payload: BrowserPayload = handoffPayload({ schemaVersion: 1, kind: 'theme-handoff-export', output: 'guidance', syntax: 'tailwind', strategy: 'fully-explicit' })
    const relay: BrowserRelay = stub(payload)
    await handleRelayNotices([notice(payload, store.activeThemeId)], relay, store, vi.fn())
    const json: string = vi.mocked(relay.publishExportResult).mock.calls[0]![1]
    expect(JSON.parse(json)).toEqual(expectedResult(store.activeThemeId, 'guidance', { syntax: 'tailwind', strategy: 'fully-explicit' }, store.getThemeState(store.activeThemeId)!))
  })

  it('rejects malformed handoff intents instead of falling back to canonical JSON', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const payload: BrowserPayload = handoffPayload({ schemaVersion: 1, kind: 'theme-handoff-export', output: 'unknown' })
    const relay: BrowserRelay = stub(payload)
    await handleRelayNotices([notice(payload, store.activeThemeId)], relay, store, vi.fn())
    expect(relay.reject).toHaveBeenCalledWith(payload.operationId, 'invalid_target', expect.any(Object))
    expect(relay.publishExportResult).not.toHaveBeenCalled()
  })

  it('rejects unavailable theme IDs and non-empty custom CSS without exporting another draft', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setCustomCss('.fi-btn { color: #123456; }')
    const before: string = JSON.stringify(store.theme)
    const unavailable: BrowserPayload = handoffPayload({ schemaVersion: 1, kind: 'theme-handoff-export', output: 'snippet' })
    const relay: BrowserRelay = stub(unavailable)
    await handleRelayNotices([notice(unavailable, 'not-this-theme')], relay, store, vi.fn())
    expect(relay.reject).toHaveBeenCalledWith(unavailable.operationId, 'theme_unavailable')
    expect(relay.publishExportResult).not.toHaveBeenCalled()
    vi.mocked(relay.reject).mockClear()
    const customCss: BrowserPayload = handoffPayload({ schemaVersion: 1, kind: 'theme-handoff-export', output: 'guidance' })
    const customRelay: BrowserRelay = stub(customCss)
    await useThemeHandoffExportRead(customCss, notice(customCss, store.activeThemeId), customRelay, store, parseThemeHandoffExportRequest(customCss.rawJson)!)
    expect(customRelay.reject).toHaveBeenCalledWith(customCss.operationId, 'unsupported_custom_css')
    expect(customRelay.acknowledgePayload).not.toHaveBeenCalled()
    expect(JSON.stringify(store.theme)).toBe(before)
  })
})

function notice(payload: BrowserPayload, themeId: string): { operationId: string; kind: 'export'; status: 'pending'; themeId: string } {
  return { operationId: payload.operationId, kind: 'export', status: 'pending', themeId }
}

function handoffPayload(input: unknown): BrowserPayload {
  const rawJson: string = JSON.stringify(input)
  return { operationId: 'e'.repeat(64), rawJson, bytes: new TextEncoder().encode(rawJson), version: 1, filename: 'filament-theme-intent.json', proposedName: 'Theme handoff export', digest: 'd'.repeat(64), byteLength: rawJson.length }
}

function stub(payload: BrowserPayload): BrowserRelay {
  return { poll: vi.fn(), heartbeat: vi.fn(), receivePayload: vi.fn<BrowserRelay['receivePayload']>().mockResolvedValue(payload), acknowledgePayload: vi.fn(), submitPreview: vi.fn(), authorizeApply: vi.fn(), publishImportResult: vi.fn(), reject: vi.fn<BrowserRelay['reject']>().mockResolvedValue(undefined), publishListResult: vi.fn(), publishExportResult: vi.fn(), publishLockResult: vi.fn(), start: vi.fn(), disconnect: vi.fn() }
}

function expectedResult(themeId: string, output: ThemeHandoffExportOutput, options: { syntax: 'vanilla' | 'tailwind'; strategy: 'minimal' | 'fully-explicit' }, state: NonNullable<ReturnType<ReturnType<typeof useThemeStore>['getThemeState']>>): { schemaVersion: number; export: Record<string, unknown> } {
  if (output === 'snippet') return { schemaVersion: state.schemaVersion, export: { themeId, output: 'snippet', filename: THEME_PANEL_PROVIDER_SNIPPET_FILENAME, php: exportPanelProviderSnippetPhp(state) } }
  if (output === 'complete-example') return { schemaVersion: state.schemaVersion, export: { themeId, output: 'complete-example', filename: THEME_PANEL_PROVIDER_EXAMPLE_FILENAME, php: exportPanelProviderCompleteExamplePhp(state) } }
  return { schemaVersion: state.schemaVersion, export: { themeId, output: 'guidance', filename: THEME_INSTALLATION_GUIDANCE_FILENAME, ...options, guidance: exportThemeInstallationGuidance(state, options) } }
}
