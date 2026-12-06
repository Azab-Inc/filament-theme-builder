import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, disposePinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { useThemeImport } from '@/composables/use-theme-import'
import { digestBytes } from '@/utils/theme-import-bytes'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'

const json = JSON.stringify(createDefaultCurrentThemeState())
let activePinia: ReturnType<typeof createPinia> | undefined
beforeEach((): void => { if (activePinia) disposePinia(activePinia); localStorage.clear(); sessionStorage.clear(); activePinia = createPinia(); setActivePinia(activePinia) })
afterEach((): void => { if (activePinia) disposePinia(activePinia); activePinia = undefined; localStorage.clear(); sessionStorage.clear() })

describe('relay import confirmation', () => {
  it('rejects stale local revisions before asking the relay for an apply grant', async () => {
    const store = useThemeStore(); const model = useThemeImport(store); const relay = relayStub()
    await model.receiveRelayPayload(await payload(), relay as never); store.setPrimaryColor('#0f766e')
    expect(await model.confirm()).toMatchObject({ ok: false })
    expect(relay.authorizeApply).not.toHaveBeenCalled()
    expect(store.themes).toHaveLength(1)
  })

  it('does not claim local persistence when authorization fails before apply', async () => {
    const store = useThemeStore(); const model = useThemeImport(store); const relay = relayStub()
    relay.authorizeApply.mockRejectedValueOnce(new Error('pairing_required'))
    await model.receiveRelayPayload(await payload(), relay as never)
    expect(await model.confirm()).toMatchObject({ ok: false })
    expect(model.state.error).toMatch(/no theme was created/i)
    expect(store.themes).toHaveLength(1)
    expect(relay.publishImportResult).not.toHaveBeenCalled()
  })

  it('commits a fresh theme once and retries a lost acknowledgement idempotently', async () => {
    const store = useThemeStore(); const model = useThemeImport(store); const relay = relayStub()
    relay.publishImportResult.mockRejectedValueOnce(new Error('lost acknowledgement'))
    store.createTheme()
    await model.receiveRelayPayload(await payload(), relay as never)
    expect(store.themes).toHaveLength(2)
    expect(await model.confirm()).toMatchObject({ ok: false })
    expect(store.activeThemeName).toBe('Relay theme'); expect(store.themes).toHaveLength(3)
    model.cancel(); expect(model.state.open).toBe(true)
    expect(await model.confirm()).toMatchObject({ ok: true })
    expect(store.themes.filter((theme) => theme.id === `import-${'c'.repeat(64)}`)).toHaveLength(1)
    expect(relay.publishImportResult).toHaveBeenCalledTimes(2)
  })

  it('rejects a duplicate confirmation while the first apply authorization is pending', async () => {
    const store = useThemeStore(); const model = useThemeImport(store); const relay = relayStub()
    store.createTheme()
    let release!: (grant: Awaited<ReturnType<typeof relay.authorizeApply>>) => void
    relay.authorizeApply.mockImplementationOnce(() => new Promise((resolve) => { release = resolve }))
    await model.receiveRelayPayload(await payload(), relay as never)
    const first = model.confirm(); expect(await model.confirm()).toMatchObject({ ok: false })
    expect(relay.authorizeApply).toHaveBeenCalledOnce()
    const [operationId, digest, revision, displayName] = relay.authorizeApply.mock.calls[0]!
    release({ version: 1, status: 'pending', grantId: 'f'.repeat(64), grantExpiresAt: Date.now() + 4_000, operationId, digest, revision, displayName })
    await new Promise((resolve) => setTimeout(resolve, 0))
    const firstResult: Awaited<typeof first> = await first
    expect(firstResult, `first confirmation failed: ${JSON.stringify(firstResult)}`).toMatchObject({ ok: true })
  })

  it('applies a non-color positional raw intent once and does not reapply after a lost acknowledgement', async () => {
    const store = useThemeStore(); const model = useThemeImport(store); const relay = relayStub()
    relay.publishImportResult.mockRejectedValueOnce(new Error('lost acknowledgement'))
    const rawJson = JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'raw', selector: '.fi-ta :is(.fi-ta-header-cell, .fi-ta-cell):nth-child(2)', property: 'padding' }, mode: 'dark', value: '12px' })
    await model.receiveRelayPayload(await intentPayload(rawJson), relay as never)
    expect(await model.confirm()).toMatchObject({ ok: false })
    expect(store.theme.rawOverrides[0]?.darkProperties?.padding).toBe('12px')
    model.cancel()
    expect(await model.confirm()).toMatchObject({ ok: true })
    expect(store.theme.rawOverrides).toHaveLength(1)
    expect(relay.publishImportResult).toHaveBeenCalledTimes(2)
  })

  it('creates a mode link through the relay and keeps link history available', async () => {
    const store = useThemeStore(); const model = useThemeImport(store); const relay = relayStub()
    const rawJson = JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'link', target: { kind: 'raw', selector: '.fi-btn', property: 'color' }, mode: 'light', value: '#123456' })
    await model.receiveRelayPayload(await intentPayload(rawJson), relay as never)
    expect(await model.confirm()).toMatchObject({ ok: true })
    expect(Object.values(store.theme.modeLinks)).toHaveLength(1)
    store.setRawOverride('.fi-btn', 'color', '#abcdef', 'dark')
    expect(store.theme.rawOverrides[0]?.properties.color).toBe('#abcdef')
    expect(store.theme.rawOverrides[0]?.darkProperties?.color).toBe('#abcdef')
    expect(store.canUndo).toBe(true)
  })
})

function relayStub() {
  return {
    acknowledgePayload: vi.fn().mockResolvedValue(undefined), submitPreview: vi.fn().mockResolvedValue(undefined), reject: vi.fn().mockResolvedValue(undefined),
    authorizeApply: vi.fn(async (operationId: string, digest: string, revision: number, displayName: string) => ({
      version: 1 as const, status: 'pending' as const, grantId: 'f'.repeat(64), grantExpiresAt: Date.now() + 4_000, operationId, digest, revision, displayName,
    })),
    publishImportResult: vi.fn().mockResolvedValue(undefined),
  }
}
async function payload() {
  const bytes = new TextEncoder().encode(json)
  return { version: 1 as const, operationId: 'c'.repeat(64), rawJson: json, bytes, filename: 'from-mcp.json', proposedName: 'Relay theme', digest: await digestBytes(bytes), byteLength: bytes.length }
}
async function intentPayload(rawJson: string) {
  const bytes = new TextEncoder().encode(rawJson)
  return { version: 1 as const, operationId: 'd'.repeat(64), rawJson, bytes, filename: 'filament-theme-intent.json', proposedName: 'Intent', digest: await digestBytes(bytes), byteLength: bytes.length }
}
