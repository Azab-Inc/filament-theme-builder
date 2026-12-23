import { beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { useThemeCssExportRead } from '@/composables/use-theme-css-export-read'
import type { BrowserPayload, BrowserRelay } from '@/composables/use-theme-relay'

beforeEach((): void => { localStorage.clear(); sessionStorage.clear(); setActivePinia(createPinia()) })

it('preserves the existing MCP refusal of drafts with unrestricted custom CSS', async (): Promise<void> => {
  const store: ReturnType<typeof useThemeStore> = useThemeStore()
  expect(store.setCustomCss('.fi-btn { color: #123456; }').valid).toBe(true)
  const before: string = JSON.stringify(store.theme)
  const payload: BrowserPayload = { operationId: 'e'.repeat(64), rawJson: '{}', bytes: new Uint8Array(), version: 1, filename: 'filament-theme-intent.json', proposedName: 'CSS export', digest: 'd'.repeat(64), byteLength: 2 }
  const relay: BrowserRelay = { poll: vi.fn(), heartbeat: vi.fn(), receivePayload: vi.fn(), acknowledgePayload: vi.fn(), submitPreview: vi.fn(), authorizeApply: vi.fn(), publishImportResult: vi.fn(), reject: vi.fn<BrowserRelay['reject']>().mockResolvedValue(undefined), publishListResult: vi.fn(), publishExportResult: vi.fn(), publishLockResult: vi.fn(), start: vi.fn(), disconnect: vi.fn() }
  await useThemeCssExportRead(payload, { operationId: payload.operationId, kind: 'export', status: 'pending', themeId: store.activeThemeId }, relay, store, { syntax: 'tailwind', strategy: 'minimal' })
  expect(relay.reject).toHaveBeenCalledWith(payload.operationId, 'unsupported_custom_css')
  expect(relay.acknowledgePayload).not.toHaveBeenCalled()
  expect(relay.publishExportResult).not.toHaveBeenCalled()
  expect(JSON.stringify(store.theme)).toBe(before)
})
