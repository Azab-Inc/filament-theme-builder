import type { OperationNoticeDto } from '@/dtos/theme-relay.dto'
import type { useThemeStore } from '@/stores/theme'
import type { BrowserPayload, BrowserRelay } from '@/composables/use-theme-relay'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeLockInventoryEntry } from '@/models/theme-lock-inventory-entry.model'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'
import { readThemeBorders } from '@/utils/theme-border-read'
import { createThemeRegistry } from '@/registry/theme-registry'
import { buildThemeLockInventory } from '@/utils/theme-lock-inventory'
import { resolveThemeLockSnapshot } from '@/utils/theme-lock-adapters'
import { parseThemeRelayIntent } from '@/utils/theme-relay-intent'
import { readThemeRelayTarget } from '@/utils/theme-relay-read'
import { buildThemeRelayDiscovery } from '@/utils/theme-relay-discovery'
import { parseThemeCssExportRequest } from '@/utils/theme-export-options-validation'
import { parseThemeHandoffExportRequest } from '@/utils/theme-handoff-export-validation'
import { useThemeCssExportRead } from '@/composables/use-theme-css-export-read'
import { useThemeHandoffExportRead } from '@/composables/use-theme-handoff-export-read'
import type { ThemeHandoffExportRequest } from '@/models/theme-handoff-export-request.model'

type ThemeStore = ReturnType<typeof useThemeStore>
type ImportHandoff = (payload: BrowserPayload, relay: BrowserRelay) => Promise<void>

export async function handleRelayNotices(notices: OperationNoticeDto[], relay: BrowserRelay, store: ThemeStore, importHandoff: ImportHandoff, handling: Set<string> = new Set<string>()): Promise<void> {
  for (const notice of notices) {
    if (notice.status !== 'pending') continue
    if (handling.has(notice.operationId)) continue
    handling.add(notice.operationId)
    try {
      if (notice.kind === 'import' || notice.kind === 'padding-read' || notice.kind === 'lock-preview') await importHandoff(await relay.receivePayload(notice.operationId), relay)
      else if (notice.kind === 'lock-inventory' || notice.kind === 'lock-read') await publishLockRead(notice, relay, store)
       else if (notice.kind === 'list') await relay.publishListResult(notice.operationId, store.themes.map((theme: ThemeStore['themes'][number]): { id: string; name: string; updatedAt: number; active: boolean } => ({
        id: theme.id, name: theme.name, updatedAt: theme.updatedAt, active: theme.id === store.activeThemeId,
      })))
      else await publishExport(notice, relay, store)
    } catch {
      await relay.reject(notice.operationId, notice.kind === 'import' || notice.kind === 'padding-read' || notice.kind === 'lock-preview' ? 'invalid_theme' : 'theme_unavailable').catch((): undefined => undefined)
      handling.delete(notice.operationId)
    }
  }
}

async function publishLockRead(notice: OperationNoticeDto, relay: BrowserRelay, store: ThemeStore): Promise<void> {
  const payload: { action?: string; identities?: string[] } = JSON.parse((await relay.receivePayload(notice.operationId)).rawJson) as { action?: string; identities?: string[] }
  const state: ThemeStateCurrent | null = notice.themeId ? store.getThemeState(notice.themeId) : null
  if (!state) { await relay.reject(notice.operationId, 'theme_unavailable'); return }
  const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
  const inventory: Array<ThemeLockInventoryEntry & { locked: boolean }> = buildThemeLockInventory(state, registry).map((entry: ThemeLockInventoryEntry): ThemeLockInventoryEntry & { locked: boolean } => ({ ...entry, locked: state.locks.entries.some((lock: ThemeStateCurrent['locks']['entries'][number]): boolean => lock.identity === entry.identity) }))
  const result: { themeId: string | undefined; revision: number; identities: Array<{ identity: string; inventory: ThemeLockInventoryEntry & { locked: boolean } | null; lock: ThemeStateCurrent['locks']['entries'][number] | null; effective: ThemeLockInventoryEntry['value'] | null }> } | { themeId: string | undefined; revision: number; inventory: Array<ThemeLockInventoryEntry & { locked: boolean }> } = payload.action === 'read'
    ? { themeId: notice.themeId, revision: store.revision, identities: (payload.identities ?? []).map((identity: string): { identity: string; inventory: ThemeLockInventoryEntry & { locked: boolean } | null; lock: ThemeStateCurrent['locks']['entries'][number] | null; effective: ThemeLockInventoryEntry['value'] | null } => ({ identity, inventory: inventory.find((entry: ThemeLockInventoryEntry & { locked: boolean }): boolean => entry.identity === identity) ?? null, lock: state.locks.entries.find((entry: ThemeStateCurrent['locks']['entries'][number]): boolean => entry.identity === identity) ?? null, effective: resolveThemeLockSnapshot(state, identity, registry)?.value ?? null })) }
    : { themeId: notice.themeId, revision: store.revision, inventory }
  await relay.publishLockResult(notice.operationId, result)
}

async function publishExport(notice: OperationNoticeDto, relay: BrowserRelay, store: ThemeStore): Promise<void> {
  try {
    const payload: BrowserPayload = await relay.receivePayload(notice.operationId)
    const cssOptions: ReturnType<typeof parseThemeCssExportRequest> = payload.filename === 'filament-theme-intent.json' ? parseThemeCssExportRequest(payload.rawJson) : null
    // Return the promise so a CSS read failure cannot fall through to canonical JSON.
    if (cssOptions) return useThemeCssExportRead(payload, notice, relay, store, cssOptions)
    const handoffRequest: ThemeHandoffExportRequest | null = payload.filename === 'filament-theme-intent.json' ? parseThemeHandoffExportRequest(payload.rawJson) : null
    if (handoffRequest) return useThemeHandoffExportRead(payload, notice, relay, store, handoffRequest)
    if (payload.filename === 'filament-theme-intent.json' && payload.rawJson === '{"schemaVersion":1,"kind":"theme-discovery"}') {
      await relay.acknowledgePayload(payload.operationId, payload.digest)
      await relay.publishExportResult(notice.operationId, JSON.stringify({ schemaVersion: 11, discovery: buildThemeRelayDiscovery(createThemeRegistry()) }))
      return
    }
    const state: ThemeStateCurrent | null = notice.themeId ? store.getThemeState(notice.themeId) : null
    if (!state) { await relay.reject(notice.operationId, 'theme_unavailable'); return }
    const intent: ReturnType<typeof parseThemeRelayIntent> = payload.filename === 'filament-theme-intent.json' ? parseThemeRelayIntent(payload.rawJson, createThemeRegistry()) : null
    if (intent?.action === 'read') {
      await relay.acknowledgePayload(payload.operationId, payload.digest)
      const read: unknown = intent.target.kind === 'padding'
        ? { paddingRead: 'padding reads use the dedicated padding operation' }
        : readThemeRelayTarget(state, intent, createThemeRegistry(), notice.themeId!, store.revision)
      await relay.publishExportResult(notice.operationId, JSON.stringify({ schemaVersion: state.schemaVersion, read }))
      return
    }
    if (payload.filename === 'filament-theme-intent.json' && !intent) { await relay.reject(notice.operationId, 'invalid_target', invalidIntentDetails(payload.rawJson) ?? { field: 'target', nextStep: 'call discovery and submit an advertised typed target' }); return }
  } catch {
    // Ordinary export operations have no payload; fall through to canonical export.
  }
  const state: ThemeStateCurrent | null = notice.themeId ? store.getThemeState(notice.themeId) : null
  if (!state) { await relay.reject(notice.operationId, 'theme_unavailable'); return }
  if (state.customCss.trim()) { await relay.reject(notice.operationId, 'unsupported_custom_css'); return }
  const canonical: ReturnType<typeof serializeCanonicalTheme> = serializeCanonicalTheme(state)
  const json: string = JSON.stringify(canonical)
  if (new TextEncoder().encode(json).byteLength > 1_048_576) { await relay.reject(notice.operationId, 'theme_unavailable'); return }
  await relay.publishExportResult(notice.operationId, json, readThemeBorders(state))
}

function invalidIntentDetails(rawJson: string): { field?: string; expected?: string | string[]; nextStep?: string } | null {
  try {
    const parsed: unknown = JSON.parse(rawJson)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const target: unknown = (parsed as Record<string, unknown>).target
      if (target && typeof target === 'object' && !Array.isArray(target) && (target as Record<string, unknown>).kind === 'palette-shade' && typeof (target as Record<string, unknown>).shade === 'string') {
        return { field: 'target.shade', expected: 'integer palette shade (50, 100, 200, 300, 400, 500, 600, 700, 800, 900, or 950)', nextStep: 'Use a numeric shade from discovery, such as 500.' }
      }
    }
  } catch { /* Keep malformed payloads on the generic safe error path. */ }
  return null
}
