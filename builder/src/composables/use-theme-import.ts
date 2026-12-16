import { shallowReactive } from 'vue'
import type { useThemeStore } from '@/stores/theme'
import type { BrowserPayload, BrowserRelay } from '@/composables/use-theme-relay'
import type { ThemeImportUi } from '@/models/theme-import-ui.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeLockValue } from '@/models/theme-lock-value.model'
import type { ThemeMutationResult } from '@/models/theme-mutation-result.model'
import type { ImportPreviewDto } from '@/dtos/theme-relay.dto'
import { MAX_THEME_IMPORT_BYTES, previewThemeImport } from '@/utils/theme-import-service'
import { createThemeRegistry } from '@/registry/theme-registry'
import { applyApprovedImport } from '@/utils/theme-relay-apply'
import { parseThemeRelayIntent, applyThemeRelayIntent } from '@/utils/theme-relay-intent'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'
import { readPadding } from '@/utils/padding-resolver'
import { digestBytes } from '@/utils/theme-import-bytes'
import { readThemeRelayTarget } from '@/utils/theme-relay-read'
import { waitForPreviewAck, type PreviewAckEvent } from '@/utils/preview-ack-channel'
import { resolveThemeLockSnapshot } from '@/utils/theme-lock-adapters'
import { fetchThemeShare, shareLoadErrorMessage } from '@/utils/theme-share'

type ThemeStore = ReturnType<typeof useThemeStore>
type RemoteImport = { payload: BrowserPayload; relay: BrowserRelay; bytes: Uint8Array; revision: number; expiresAt: number; recordId?: string; intent?: ReturnType<typeof parseThemeRelayIntent> }

export function useThemeImport(store: ThemeStore): ThemeImportUi {
  const state: ThemeImportUi['state'] = shallowReactive({ preview: null, filename: '', proposedName: '', error: null, open: false, applying: false, canCancel: true, operationId: null, shared: false }) as ThemeImportUi['state']
  let remote: RemoteImport | null = null
  async function chooseFile(file: File): Promise<void> {
    remote = null; state.open = true; state.shared = false; state.canCancel = true; state.preview = null; state.filename = file.name; state.error = null
     const fallback: string = file.name.split(/[\\/]/).pop()?.replace(/\.json$/i, '').trim() || 'Untitled'
    state.proposedName = fallback
    if (file.size > MAX_THEME_IMPORT_BYTES) { state.error = 'Theme import exceeds the 1 MiB limit'; return }
    try {
       const result: Awaited<ReturnType<typeof previewThemeImport>> = await previewThemeImport(new Uint8Array(await file.arrayBuffer()), file.name, fallback, createThemeRegistry())
      if (result.valid) state.preview = result.preview
      else state.error = result.message
    } catch { state.error = 'Unable to read or preview this theme file' }
  }
  async function loadSharedTheme(publicId: string | null): Promise<void> {
    remote = null
    state.open = true; state.shared = true; state.canCancel = true; state.applying = false
    state.preview = null; state.error = null; state.operationId = null; state.filename = ''; state.proposedName = ''
    if (!publicId) { state.error = shareLoadErrorMessage('invalid_link'); return }
    const fetched: Awaited<ReturnType<typeof fetchThemeShare>> = await fetchThemeShare(publicId)
    if (!fetched.ok) { state.error = shareLoadErrorMessage(fetched.error); return }
    const name: string = `Shared theme ${publicId.slice(0, 8)}`
    state.filename = `shared-${publicId.slice(0, 8)}.json`; state.proposedName = name
    try {
      const bytes: Uint8Array = new TextEncoder().encode(JSON.stringify(fetched.value.theme))
      const result: Awaited<ReturnType<typeof previewThemeImport>> = await previewThemeImport(bytes, state.filename, name, createThemeRegistry())
      if (!result.valid) { state.error = shareLoadErrorMessage('invalid_theme'); return }
      state.preview = result.preview
    } catch { state.error = shareLoadErrorMessage('invalid_theme') }
  }
  async function receiveRelayPayload(payload: BrowserPayload, relay: BrowserRelay): Promise<void> {
    state.shared = false
    if (state.open) { await relay.reject(payload.operationId, 'operation_failed').catch((): undefined => undefined); return }
     const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const toolIntent: boolean = payload.filename === 'filament-theme-intent.json' || payload.filename === 'filament-theme-lock.json'
    if (payload.filename === 'filament-theme-lock.json') {
      try {
         const lockPayload: { themeId?: string; revision?: number } = JSON.parse(payload.rawJson) as { themeId?: string; revision?: number }
        if (lockPayload.themeId !== store.activeThemeId || lockPayload.revision !== store.revision) {
          await relay.reject(payload.operationId, 'stale_revision')
          state.error = 'Theme lock confirmation is stale'
          state.open = false
          return
        }
      } catch {
        await relay.reject(payload.operationId, 'invalid_theme')
        state.error = 'Unable to validate the theme lock payload'
        state.open = false
        return
      }
    }
     const intentPayload: string = payload.filename === 'filament-theme-lock.json' ? lockPayloadToIntent(payload.rawJson) : payload.rawJson
     const intent: ReturnType<typeof parseThemeRelayIntent> = payload.filename === 'filament-theme-intent.json' || payload.filename === 'filament-theme-lock.json' ? parseThemeRelayIntent(intentPayload, registry) : null
    remote = { payload, relay, bytes: new TextEncoder().encode(payload.rawJson), revision: store.revision, expiresAt: Date.now() + 300_000, ...(intent ? { intent } : {}) }; state.operationId = payload.operationId
    state.open = true; state.preview = null; state.filename = payload.filename; state.proposedName = payload.proposedName; state.error = null
    state.canCancel = true
     let result: Awaited<ReturnType<typeof previewThemeImport>>
    try {
       const previewBytes: Uint8Array = intent
        ? new TextEncoder().encode(JSON.stringify(serializeCanonicalTheme(intent.action === 'read' ? store.theme : applyThemeRelayIntent(serializeCanonicalTheme(store.theme), intent, registry))))
        : remote.bytes
      result = await previewThemeImport(previewBytes, intent ? 'filament-theme.json' : payload.filename, payload.proposedName, registry)
    }
      catch (error) {
        const locked: boolean = error instanceof Error && error.message === 'locked'
        await rejectRemote(remote, locked ? 'locked' : 'invalid_theme', locked ? { field: 'target', expected: 'unlocked target', nextStep: 'Choose an unlocked target or submit a typed batch to receive a skipped locked value.' } : undefined)
        state.error = locked ? 'This target is locked. Choose an unlocked target or submit a typed batch to receive a skipped locked value.' : 'Unable to validate this relay theme'
        remote = null; state.open = !toolIntent; state.preview = null; return
      }
    if (payload.version !== 1 || !result.valid || await digestBytes(remote.bytes) !== payload.digest || remote.bytes.byteLength !== payload.byteLength
      || remote.bytes.byteLength > MAX_THEME_IMPORT_BYTES) {
       await rejectRemote(remote, 'invalid_theme'); state.error = result.valid ? 'Relay payload digest or size did not match' : result.message; remote = null; state.open = !toolIntent; state.preview = null; return
    }
    if (result.preview.state.customCss.trim()) {
      await rejectRemote(remote, 'invalid_theme')
      state.error = 'Relay imports cannot include custom CSS'
      remote = null; state.open = !toolIntent; state.preview = null; return
    }
    try {
      if (intent) {
        result.preview.candidateDigest = result.preview.payloadDigest
        result.preview.payloadDigest = payload.digest
        result.preview.mutationResult = previewMutationResult(store, intent)
      }
      if (intent?.action === 'read') {
        await relay.acknowledgePayload(payload.operationId, payload.digest)
        const readState: ThemeStateCurrent = JSON.parse(JSON.stringify(serializeCanonicalTheme(store.theme))) as ThemeStateCurrent
        const read: unknown = intent.target.kind === 'padding'
          ? readPadding(readState, registry, { targetId: intent.target.targetId, selectedContext: intent.target.context })
          : readThemeRelayTarget(readState, intent, registry, store.activeThemeId, store.revision)
        await relay.publishExportResult(payload.operationId, JSON.stringify({ schemaVersion: store.theme.schemaVersion, read }))
        remote = null; state.open = false; state.preview = null
        return
      }
      await relay.acknowledgePayload(payload.operationId, payload.digest)
      await relay.submitPreview(payload.operationId, previewDto(result.preview, intent ? payload.digest : undefined))
      state.preview = result.preview
      } catch {
       await relay.reject(payload.operationId, 'operation_failed').catch((): undefined => undefined); state.error = 'The browser relay could not prepare this import'; remote = null; state.open = !toolIntent; state.preview = null
    }
  }
   async function confirm(): Promise<Awaited<ReturnType<ThemeImportUi['confirm']>>> {
    if (!state.preview) return { ok: false as const, error: 'Choose a valid theme file first' }
    if (remote) return confirmRemote()
     const operationId: string = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte: number): string => byte.toString(16).padStart(2, '0')).join('')
     const result: ReturnType<ThemeStore['importFreshTheme']> = store.importFreshTheme({ operationId, payloadDigest: state.preview.payloadDigest, state: state.preview.state, name: state.proposedName })
    if (result.ok) { state.open = false; state.shared = false }
    else state.error = result.error
    return result
  }
  return { state, chooseFile, loadSharedTheme, receiveRelayPayload, setName: (name: string): void => { state.proposedName = name }, confirm,
      cancel: (): void => {
      if (remote?.recordId) { state.error = 'Import is saved locally; retry confirmation to finish relay acknowledgement.'; return }
      if (remote) void rejectRemote(remote, 'operation_failed')
      remote = null; state.operationId = null; state.open = false; state.preview = null; state.error = null; state.canCancel = true; state.shared = false
    } }

  async function confirmRemote(): Promise<Awaited<ReturnType<ThemeImportUi['confirm']>>> {
     const current: RemoteImport = remote!
    if (state.applying) return { ok: false as const, error: 'Import confirmation is already in progress' }
    if (store.revision !== current.revision && !current.recordId) return rejectStale(current)
    state.applying = true
    try {
       const revision: number = current.recordId && !current.intent ? store.revision : current.revision
       const grant: Awaited<ReturnType<BrowserRelay['authorizeApply']>> = await current.relay.authorizeApply(current.payload.operationId, current.payload.digest, revision, state.proposedName, state.preview?.candidateDigest)
      if (grant.status !== 'pending' || !grant.grantId || grant.grantExpiresAt <= Date.now() || grant.grantExpiresAt > Date.now() + 5_000) return rejectStale(current)
        if (current.intent) {
           if (current.intent.action === 'read') {
             const readState: ThemeStateCurrent = structuredClone(store.theme) as ThemeStateCurrent
             const read: unknown = current.intent.target.kind === 'padding'
               ? readPadding(readState, createThemeRegistry(), { targetId: current.intent.target.targetId, selectedContext: current.intent.target.context })
               : readThemeRelayTarget(readState, current.intent, createThemeRegistry(), store.activeThemeId, store.revision)
             await current.relay.publishExportResult(current.payload.operationId, JSON.stringify({ schemaVersion: store.theme.schemaVersion, read }))
            remote = null; state.open = false
            return { ok: true as const, record: { id: current.payload.operationId, name: state.proposedName, updatedAt: Date.now() } }
          }
          if (current.recordId) {
            await current.relay.publishImportResult(current.payload.operationId, grant.grantId, current.recordId, current.payload.digest, relayMutationResult(store, { status: 'unavailable', themeId: store.activeThemeId, revision: store.revision, mode: 'light' }, current.intent))
            remote = null; state.open = false
            return { ok: true as const, record: { id: current.recordId, name: state.proposedName, updatedAt: Date.now() } }
          }
         if (store.revision !== revision) return rejectStale(current)
           const applied: ReturnType<ThemeStore['applyRelayIntent']> = store.applyRelayIntent(current.intent)
          if (!applied.ok) return rejectStale(current, applied.error)
           const persisted: ReturnType<ThemeStore['saveTheme']> = store.saveTheme()
           if (!persisted.ok) return rejectStale(current, persisted.error)
           const previewAck: PreviewAckEvent = await waitForPreviewAck({ themeId: store.activeThemeId, revision: store.revision, ...(current.intent.mode ? { mode: current.intent.mode } : {}) })
           current.recordId = current.payload.operationId
         state.canCancel = false
            await current.relay.publishImportResult(current.payload.operationId, grant.grantId, current.recordId, current.payload.digest, relayMutationResult(store, previewAck, current.intent))
         remote = null; state.open = false
         return { ok: true as const, record: { id: current.recordId, name: state.proposedName, updatedAt: Date.now() } }
       }
       const result: Awaited<ReturnType<typeof applyApprovedImport>> = await applyApprovedImport(store, { operationId: current.payload.operationId, payloadDigest: current.payload.digest,
        rawBytes: current.bytes, filename: current.payload.filename, sourceProposedName: current.payload.proposedName, proposedName: state.proposedName,
        sourceVersion: state.preview!.sourceVersion, state: state.preview!.state, expectedRevision: revision,
        grant, operationExpiresAt: current.expiresAt })
      if (!result.ok) return rejectStale(current, result.error)
      current.recordId = result.record.id
      state.canCancel = false
      await current.relay.publishImportResult(current.payload.operationId, grant.grantId, result.record.id, current.payload.digest)
      remote = null; state.open = false
      return result
    } catch (error) {
      state.error = `${current.recordId
        ? 'Import was saved locally but relay acknowledgement is pending; retry confirmation.'
        : 'Relay authorization failed; no theme was created.'} ${error instanceof Error ? error.message : ''}`.trim()
      return { ok: false as const, error: state.error }
    } finally { state.applying = false }
  }
  async function rejectStale(current: RemoteImport, error = 'Relay import confirmation is stale'): Promise<{ ok: false; error: string }> {
     const stale: boolean = /stale/i.test(error)
    await rejectRemote(current, stale ? 'stale_revision' : 'apply_failed')
    state.error = stale ? error : 'The imported theme could not be saved locally.'
    return { ok: false, error: state.error }
  }
}

function lockPayloadToIntent(raw: string): string {
  const payload: { action?: string; changes?: Array<{ identity: string; value?: ThemeLockValue }> } = JSON.parse(raw) as { action?: string; changes?: Array<{ identity: string; value?: ThemeLockValue }> }
  if (payload.action === 'lock' || payload.action === 'unlock') return JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: payload.action, target: { kind: 'lock', identity: payload.changes?.[0]?.identity ?? '' } })
  return JSON.stringify({ schemaVersion: 1, kind: 'theme-intent', action: 'apply-values', target: { kind: 'values', changes: payload.changes ?? [] } })
}

function previewDto(preview: NonNullable<ThemeImportUi['state']['preview']>, relayDigest?: string): ImportPreviewDto {
  return { sourceVersion: preview.sourceVersion, targetVersion: preview.targetVersion, migrationPath: preview.migrationPath,
     displayName: preview.displayName, summary: preview.summary, warnings: preview.warnings, payloadDigest: relayDigest ?? preview.payloadDigest,
     ...(relayDigest && preview.candidateDigest ? { candidateDigest: preview.candidateDigest } : {}), byteLength: preview.byteLength, ...(preview.mutationResult ? { mutationResult: preview.mutationResult } : {}) }
}
async function rejectRemote(remote: RemoteImport, category: string, details?: { field?: string; expected?: string | string[]; nextStep?: string }): Promise<void> { await (details ? remote.relay.reject(remote.payload.operationId, category, details) : remote.relay.reject(remote.payload.operationId, category)).catch((): undefined => undefined) }

function relayMutationResult(store: ThemeStore, previewAck: PreviewAckEvent, intent: NonNullable<RemoteImport['intent']>): ThemeMutationResult {
  const identities: string[] = intent.target.kind === 'values'
    ? intent.target.changes.map(({ identity }: { identity: string }): string => identity).slice(0, 256)
    : [...store.lastMutationResult.applied, ...store.lastMutationResult.skipped.map(({ identity }: { identity: string }): string => identity)].slice(0, 256)
  const previewStatus: ThemeMutationResult['previewStatus'] = previewAck.status === 'stale' ? 'unavailable' : previewAck.status === 'pending' ? 'pending' : previewAck.status
  return { ...store.lastMutationResult, themeId: store.activeThemeId, revision: store.revision, persisted: true, previewStatus, observed: false, previewAck: { ...(previewAck.nonce ? { nonce: previewAck.nonce } : {}), themeId: store.activeThemeId, revision: store.revision, ...(previewAck.mode ? { mode: previewAck.mode } : {}), identities } }
}

function previewMutationResult(store: ThemeStore, intent: NonNullable<RemoteImport['intent']>): ThemeMutationResult | undefined {
  if (intent.action !== 'apply-values' || intent.target.kind !== 'values') return undefined
  const before: ThemeStateCurrent = JSON.parse(JSON.stringify(store.theme)) as ThemeStateCurrent
  const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
  const candidate: ThemeStateCurrent = applyThemeRelayIntent(before, intent, registry)
  const skipped: ThemeMutationResult['skipped'] = intent.target.changes.filter(({ identity }: { identity: string }): boolean => before.locks.entries.some((entry: ThemeStateCurrent['locks']['entries'][number]): boolean => entry.identity === identity)).map(({ identity }: { identity: string }): ThemeMutationResult['skipped'][number] => ({ identity, reason: 'locked' }))
  const effectiveDiff: NonNullable<ThemeMutationResult['effectiveDiff']> = intent.target.changes.slice(0, 256).map(({ identity }: { identity: string }): NonNullable<ThemeMutationResult['effectiveDiff']>[number] => ({ identity, before: resolveThemeLockSnapshot(before, identity, registry)?.value ?? null, after: resolveThemeLockSnapshot(candidate, identity, registry)?.value ?? null }))
  const applied: string[] = intent.target.changes.map(({ identity }: { identity: string }): string => identity).filter((identity: string): boolean => !skipped.some(({ identity: skippedIdentity }: { identity: string }): boolean => skippedIdentity === identity))
  return { ok: applied.length > 0, applied, skipped, effectiveDiff, persisted: false, previewStatus: 'pending', observed: false, themeId: store.activeThemeId, revision: store.revision }
}
