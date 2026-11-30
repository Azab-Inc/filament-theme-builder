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

type ThemeStore = ReturnType<typeof useThemeStore>
type ImportHandoff = (payload: BrowserPayload, relay: BrowserRelay) => Promise<void>

export async function handleRelayNotices(notices: OperationNoticeDto[], relay: BrowserRelay, store: ThemeStore, importHandoff: ImportHandoff): Promise<void> {
  for (const notice of notices) {
    if (notice.status !== 'pending') continue
    try {
      if (notice.kind === 'import' || notice.kind === 'padding-read' || notice.kind === 'lock-preview') await importHandoff(await relay.receivePayload(notice.operationId), relay)
      else if (notice.kind === 'lock-inventory' || notice.kind === 'lock-read') await publishLockRead(notice, relay, store)
       else if (notice.kind === 'list') await relay.publishListResult(notice.operationId, store.themes.map((theme: ThemeStore['themes'][number]): { id: string; name: string; updatedAt: number; active: boolean } => ({
        id: theme.id, name: theme.name, updatedAt: theme.updatedAt, active: theme.id === store.activeThemeId,
      })))
      else await publishExport(notice, relay, store)
    } catch {
      await relay.reject(notice.operationId, notice.kind === 'import' || notice.kind === 'padding-read' || notice.kind === 'lock-preview' ? 'invalid_theme' : 'theme_unavailable').catch((): undefined => undefined)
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
  const state: ThemeStateCurrent | null = notice.themeId ? store.getThemeState(notice.themeId) : null
  if (!state || state.customCss.trim()) { await relay.reject(notice.operationId, 'theme_unavailable'); return }
  const canonical: ReturnType<typeof serializeCanonicalTheme> = serializeCanonicalTheme(state)
  const json: string = JSON.stringify({ ...canonical, border_read: readThemeBorders(state) })
  if (new TextEncoder().encode(json).byteLength > 1_048_576) { await relay.reject(notice.operationId, 'theme_unavailable'); return }
  await relay.publishExportResult(notice.operationId, json)
}
