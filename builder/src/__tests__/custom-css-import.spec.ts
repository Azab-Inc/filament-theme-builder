import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { createThemeRegistry } from '@/registry/theme-registry'
import { useThemeStore } from '@/stores/theme'
import { applyApprovedImport } from '@/utils/theme-relay-apply'
import { createDefaultThemeState } from '@/utils/foundation-defaults'
import { parseAndMigrateTheme, previewThemeImport } from '@/utils/theme-import-service'

const bytes: (value: unknown) => Uint8Array = (value: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(value))

describe('custom CSS import boundaries', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('accepts and preserves validated custom CSS in a local JSON import', (): void => {
    const state: ReturnType<typeof createDefaultThemeState> = { ...createDefaultThemeState(), customCss: '.fi-btn { color: red; }' }

    expect(parseAndMigrateTheme(bytes(state), 'theme.json', 'Theme', createThemeRegistry())).toMatchObject({
      ok: true,
      value: { schemaVersion: 10, customCss: '.fi-btn { color: red; }' },
    })
  })

  it('rejects unsafe custom CSS with a typed import failure', (): void => {
    const state: ReturnType<typeof createDefaultThemeState> = { ...createDefaultThemeState(), customCss: '@import "https://example.test/x.css";' }

    expect(parseAndMigrateTheme(bytes(state), 'theme.json', 'Theme', createThemeRegistry())).toMatchObject({
      ok: false,
      category: 'invalid_custom_css',
    })
  })

  it('still rejects a fully consistent relay import that contains custom CSS', async (): Promise<void> => {
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const state: ReturnType<typeof createDefaultThemeState> = { ...createDefaultThemeState(), customCss: '.fi-btn { color: red; }' }
    const rawBytes: Uint8Array = bytes(state)
    const preview: Awaited<ReturnType<typeof previewThemeImport>> = await previewThemeImport(rawBytes, 'relay.json', 'Relay import', createThemeRegistry())
    if (!preview.valid) throw new Error('fixture rejected')

    const result: Awaited<ReturnType<typeof applyApprovedImport>> = await applyApprovedImport(store, {
      operationId: 'a'.repeat(64),
      payloadDigest: preview.preview.payloadDigest,
      rawBytes,
      filename: 'relay.json',
      sourceProposedName: 'Relay import',
      proposedName: 'Relay import',
      sourceVersion: 10,
      state: preview.preview.state,
      expectedRevision: store.revision,
      grant: {
        version: 1,
        status: 'pending',
        grantId: 'f'.repeat(64),
        grantExpiresAt: Date.now() + 5_000,
        operationId: 'a'.repeat(64),
        digest: preview.preview.payloadDigest,
        revision: store.revision,
        displayName: 'Relay import',
      },
      operationExpiresAt: Date.now() + 300_000,
    })

    expect(result).toMatchObject({ ok: false, error: 'Relay imports cannot include custom CSS' })
    expect(store.themes).toHaveLength(1)
  })
})
