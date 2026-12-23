import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { useThemeImport } from '@/composables/use-theme-import'
import { digestBytes } from '@/utils/theme-import-bytes'
import { createDefaultThemeState } from '@/utils/foundation-defaults'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'
import { createThemeRegistry } from '@/registry/theme-registry'
import { parseThemeRelayIntent, applyThemeRelayIntent } from '@/utils/theme-relay-intent'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { BrowserPayload, BrowserRelay } from '@/composables/use-theme-relay'
import type { ThemeImportUi } from '@/models/theme-import-ui.model'

const json: string = '{"schemaVersion":1,"colors":{"primary":"#123456"}}'
beforeEach((): void => { localStorage.clear(); setActivePinia(createPinia()) })

describe('relay import preview boundary', (): void => {
  it('routes verified bytes into the isolated preview and acknowledges receipt', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore(); const model: ThemeImportUi = useThemeImport(store); const relay: ReturnType<typeof relayStub> = relayStub(); const input: Awaited<ReturnType<typeof payload>> = await payload()
    await model.receiveRelayPayload(input, relay)
    expect(model.state.preview?.migrationPath).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(store.themes).toHaveLength(1)
    expect(relay.acknowledgePayload).toHaveBeenCalledWith(input.operationId, input.digest)
    expect(relay.submitPreview).toHaveBeenCalledWith(input.operationId, expect.objectContaining({ payloadDigest: input.digest, byteLength: input.byteLength }))
  })

  it('rejects digest mismatch without receipt or theme mutation', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore(); const model: ThemeImportUi = useThemeImport(store); const relay: ReturnType<typeof relayStub> = relayStub(); const input: Awaited<ReturnType<typeof payload>> = await payload()
    await model.receiveRelayPayload({ ...input, digest: 'e'.repeat(64) }, relay)
    expect(model.state.preview).toBeNull()
    expect(relay.acknowledgePayload).not.toHaveBeenCalled()
    expect(relay.reject).toHaveBeenCalledWith(input.operationId, 'invalid_theme')
    expect(store.themes).toHaveLength(1)
  })

  it('rejects a CSS-bearing theme before receipt or apply', async (): Promise<void> => {
    const model: ThemeImportUi = useThemeImport(useThemeStore()); const relay: ReturnType<typeof relayStub> = relayStub(); const state: ReturnType<typeof createDefaultThemeState> = createDefaultThemeState()
    state.customCss = '.fi-btn { color: red; }'
    const input: Awaited<ReturnType<typeof payload>> = await payload(JSON.stringify(state), 'd')
    await model.receiveRelayPayload(input, relay)
    expect(model.state.preview).toBeNull()
    expect(relay.acknowledgePayload).not.toHaveBeenCalled()
    expect(relay.reject).toHaveBeenCalledWith(input.operationId, 'invalid_theme')
    expect(model.state.open).toBe(true)
  })

  it('rejects malformed tool intents promptly without leaving an import dialog open', async (): Promise<void> => {
    const model: ThemeImportUi = useThemeImport(useThemeStore())
    const relay: ReturnType<typeof relayStub> = relayStub()
    const input: Awaited<ReturnType<typeof payload>> = await payload(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'apply-values', target: { kind: 'values', changes: [{ identity: 'foundation.density:shared', value: 'invalid' }] } }), 'malformed-intent')
    input.filename = 'filament-theme-intent.json'
    await model.receiveRelayPayload(input, relay)
    expect(relay.reject).toHaveBeenCalledWith(input.operationId, 'invalid_theme')
    expect(model.state.open).toBe(false)
    expect(model.state.preview).toBeNull()
  })

  it('rejects a direct edit of a locked target with an actionable locked category and no mutation', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const identity: string = 'foundation.surfaces.page:light'
    expect((await store.lockValue(identity)).ok).toBe(true)
    const before: string = store.theme.foundations.surfaces.page.light
    const model: ThemeImportUi = useThemeImport(store)
    const relay: ReturnType<typeof relayStub> = relayStub()
    const input: Awaited<ReturnType<typeof payload>> = await payload(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'foundation', path: 'surfaces.page' }, mode: 'light', value: '#010203' }), 'locked-direct')
    input.filename = 'filament-theme-intent.json'
    await model.receiveRelayPayload(input, relay)
    expect(relay.reject).toHaveBeenCalledWith(input.operationId, 'locked', { field: 'target', expected: 'unlocked target', nextStep: 'Choose an unlocked target or submit a typed batch to receive a skipped locked value.' })
    expect(store.theme.foundations.surfaces.page.light).toBe(before)
    expect(model.state.preview).toBeNull()
  })

  it('rejects locked palette shade set and reset intents with the same safe category', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const identity: string = 'foundation.palettes.primary.shades.500:light'
    expect((await store.lockValue(identity)).ok).toBe(true)
    const before: string = store.theme.foundations.palettes.primary.shades[500]!
    const model: ThemeImportUi = useThemeImport(store)
    const relay: ReturnType<typeof relayStub> = relayStub()
    const setInput: Awaited<ReturnType<typeof payload>> = await payload(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'palette-shade', name: 'primary', shade: 500 }, mode: 'light', value: '#010203' }), 'locked-palette-set')
    setInput.filename = 'filament-theme-intent.json'
    await model.receiveRelayPayload(setInput, relay)
    const resetInput: Awaited<ReturnType<typeof payload>> = await payload(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'reset', target: { kind: 'palette-shade', name: 'primary', shade: 500 }, mode: 'light' }), 'locked-palette-reset')
    resetInput.filename = 'filament-theme-intent.json'
    await model.receiveRelayPayload(resetInput, relay)
    expect(relay.reject).toHaveBeenNthCalledWith(1, setInput.operationId, 'locked', expect.objectContaining({ nextStep: expect.stringContaining('typed batch') }))
    expect(relay.reject).toHaveBeenNthCalledWith(2, resetInput.operationId, 'locked', expect.objectContaining({ nextStep: expect.stringContaining('typed batch') }))
    expect(store.theme.foundations.palettes.primary.shades[500]).toBe(before)
  })

  it('previews a semantic/raw intent through the canonical browser domain without mutating before confirmation', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore(); const model: ThemeImportUi = useThemeImport(store); const relay: ReturnType<typeof relayStub> = relayStub()
    const rawJson: string = JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'raw', selector: '.fi-btn', property: 'color' }, mode: 'dark', value: '#123456' })
    const input: Awaited<ReturnType<typeof payload>> = await payload(rawJson, 'intent'); input.filename = 'filament-theme-intent.json'
    await model.receiveRelayPayload(input, relay)
    expect(model.state.preview).not.toBeNull()
    expect(model.state.preview?.payloadDigest).toBe(input.digest)
    expect(model.state.preview?.candidateDigest).toMatch(/^[a-f0-9]{64}$/)
    expect(store.theme.rawOverrides).toEqual([])
    expect(relay.acknowledgePayload).toHaveBeenCalledWith(input.operationId, input.digest)
  })

  it('keeps a nullable lightLogo clear confirmation-ready after a valid asset value', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    store.setBrandingSetting('lightLogo', `${'a'.repeat(64)}/${'b'.repeat(40)}.png`)
    expect(Object.keys(serializeCanonicalTheme(store.theme)).filter((key: string): boolean => !['schemaVersion', 'colors', 'foundations', 'overrides', 'rawOverrides', 'customCss', 'icons', 'branding', 'padding', 'modeLinks', 'borderEdges', 'uniqueElementIds', 'locks', 'charts'].includes(key))).toEqual([])
    const model: ThemeImportUi = useThemeImport(store); const relay: ReturnType<typeof relayStub> = relayStub()
    const rawJson: string = JSON.stringify({ action: 'apply', changes: [{ identity: 'theme.branding.lightLogo:shared', value: null }] })
    const intent: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'apply-values', target: { kind: 'values', changes: [{ identity: 'theme.branding.lightLogo:shared', value: null }] } }), createThemeRegistry())!
    const candidate: ThemeStateCurrent = applyThemeRelayIntent(serializeCanonicalTheme(store.theme), intent, createThemeRegistry())
    expect(Object.keys(candidate).filter((key: string): boolean => !['schemaVersion', 'colors', 'foundations', 'overrides', 'rawOverrides', 'customCss', 'icons', 'branding', 'padding', 'modeLinks', 'borderEdges', 'uniqueElementIds', 'locks', 'charts'].includes(key))).toEqual([])
    const input: Awaited<ReturnType<typeof payload>> = await payload(rawJson, 'nullable-asset'); input.filename = 'filament-theme-lock.json'
    input.rawJson = JSON.stringify({ schemaVersion: 10, themeId: store.activeThemeId, revision: store.revision, action: 'apply', changes: [{ identity: 'theme.branding.lightLogo:shared', value: null }] })
    input.bytes = new TextEncoder().encode(input.rawJson); input.digest = await digestBytes(input.bytes); input.byteLength = input.bytes.length
    await model.receiveRelayPayload(input, relay)
    expect(model.state.error).toBeNull()
    expect(model.state.preview?.state.branding.lightLogo).toBeNull()
    expect(model.state.preview?.candidateDigest).toMatch(/^[a-f0-9]{64}$/)
    expect(relay.submitPreview).toHaveBeenCalledWith(input.operationId, expect.objectContaining({ payloadDigest: input.digest }))
  })

  it('keeps nullable topNavigation reset confirmation-ready', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore(); store.setBrandingSetting('topNavigation', true)
    const model: ThemeImportUi = useThemeImport(store); const relay: ReturnType<typeof relayStub> = relayStub()
    const rawJson: string = JSON.stringify({ schemaVersion: 10, themeId: store.activeThemeId, revision: store.revision, action: 'apply', changes: [{ identity: 'theme.branding.topNavigation:shared', value: null }] })
    const input: Awaited<ReturnType<typeof payload>> = await payload(rawJson, 'nullable-nav'); input.filename = 'filament-theme-lock.json'
    await model.receiveRelayPayload(input, relay)
    expect(model.state.error).toBeNull()
    expect(model.state.preview?.state.branding.topNavigation).toBeNull()
    expect(model.state.preview?.candidateDigest).toMatch(/^[a-f0-9]{64}$/)
  })

  it('keeps an owning FontChoice composite confirmation-ready', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore(); const model: ThemeImportUi = useThemeImport(store); const relay: ReturnType<typeof relayStub> = relayStub()
    const rawJson: string = JSON.stringify({ schemaVersion: 10, themeId: store.activeThemeId, revision: store.revision, action: 'apply', changes: [{ identity: 'theme.branding.brandTypography:shared', value: { kind: 'curated', name: 'Inter', family: 'Inter', provider: 'google-fonts' } }] })
    const input: Awaited<ReturnType<typeof payload>> = await payload(rawJson, 'composite-font'); input.filename = 'filament-theme-lock.json'
    await model.receiveRelayPayload(input, relay)
    expect(model.state.error).toBeNull(); expect(model.state.preview?.state.branding.brandTypography).toMatchObject({ name: 'Inter', family: 'Inter' }); expect(model.state.preview?.candidateDigest).toMatch(/^[a-f0-9]{64}$/)
  })

  it('rejects forged intent byte lengths before receipt', async (): Promise<void> => {
    const model: ThemeImportUi = useThemeImport(useThemeStore()); const relay: ReturnType<typeof relayStub> = relayStub(); const input: Awaited<ReturnType<typeof payload>> = await payload('{}', 'e')
    input.filename = 'filament-theme-intent.json'; input.byteLength++
    await model.receiveRelayPayload(input, relay)
    expect(relay.acknowledgePayload).not.toHaveBeenCalled()
    expect(relay.reject).toHaveBeenCalledWith(input.operationId, 'invalid_theme')
  })

  it('cancels preview without mutation and rejects the remote operation', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore(); const model: ThemeImportUi = useThemeImport(store); const relay: ReturnType<typeof relayStub> = relayStub(); const input: Awaited<ReturnType<typeof payload>> = await payload()
    await model.receiveRelayPayload(input, relay); model.cancel(); await Promise.resolve()
    expect(store.themes).toHaveLength(1)
    expect(relay.reject).toHaveBeenCalledWith(input.operationId, 'operation_failed')
  })

  it('does not replace an already-open local preview', async (): Promise<void> => {
    const model: ThemeImportUi = useThemeImport(useThemeStore()); await model.chooseFile(new File([json], 'local.json'))
    const relay: ReturnType<typeof relayStub> = relayStub(); const input: Awaited<ReturnType<typeof payload>> = await payload(); const localFilename: string = model.state.filename
    await model.receiveRelayPayload(input, relay)
    expect(model.state.filename).toBe(localFilename)
    expect(relay.reject).toHaveBeenCalledWith(input.operationId, 'operation_failed')
    expect(relay.acknowledgePayload).not.toHaveBeenCalled()
  })
})

function relayStub(): BrowserRelay {
  return {
    poll: vi.fn<BrowserRelay['poll']>(), heartbeat: vi.fn<BrowserRelay['heartbeat']>(),
    receivePayload: vi.fn<BrowserRelay['receivePayload']>(), acknowledgePayload: vi.fn<BrowserRelay['acknowledgePayload']>().mockResolvedValue(undefined),
    submitPreview: vi.fn<BrowserRelay['submitPreview']>().mockResolvedValue(undefined), authorizeApply: vi.fn<BrowserRelay['authorizeApply']>(),
    publishImportResult: vi.fn<BrowserRelay['publishImportResult']>(), reject: vi.fn<BrowserRelay['reject']>().mockResolvedValue(undefined),
    publishListResult: vi.fn<BrowserRelay['publishListResult']>(), publishExportResult: vi.fn<BrowserRelay['publishExportResult']>(),
    publishLockResult: vi.fn<BrowserRelay['publishLockResult']>(), start: vi.fn<BrowserRelay['start']>(), disconnect: vi.fn<BrowserRelay['disconnect']>(),
  }
}
async function payload(rawJson: string = json, id: string = 'c'): Promise<BrowserPayload> {
  const bytes: Uint8Array = new TextEncoder().encode(rawJson)
  return { version: 1 as const, operationId: id.repeat(64), rawJson, bytes, filename: 'from-mcp.json', proposedName: 'Relay theme', digest: await digestBytes(bytes), byteLength: bytes.length }
}
