import type { ThemeMode } from '@/models/foundations.model'
import type { ThemeLockRecord } from '@/models/theme-lock-record.model'
import type { ThemeLockOperationResult } from '@/models/theme-lock-operation-result.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeLockContext } from '@/models/theme-lock-context.model'
import { cloneTheme, setPath } from '@/utils/theme-store-helpers'
import { createFoundationLock, createThemeLock, findFoundationLock, foundationLockIdentity } from '@/utils/theme-locks'
import { validateFoundationState } from '@/utils/foundation-validation'
import type { ThemeMutationResult } from '@/models/theme-mutation-result.model'

export function useThemeLocks(context: ThemeLockContext): {
  lockFoundationValue: (path: string, mode: ThemeMode) => Promise<ThemeLockOperationResult>
  unlockFoundationValue: (path: string, mode: ThemeMode) => ThemeLockOperationResult
  setFoundationValue: (path: string, value: string, mode: ThemeMode) => ThemeLockOperationResult
  resetFoundationValue: (path: string, mode: ThemeMode) => ThemeLockOperationResult
  applyFoundationValues: (changes: Array<{ path: string; mode: ThemeMode; value: string }>) => ThemeLockOperationResult
  lockValue: (identity: string) => Promise<ThemeLockOperationResult>
  unlockValue: (identity: string) => ThemeLockOperationResult
} {
  async function lockFoundationValue(path: string, mode: ThemeMode): Promise<ThemeLockOperationResult> {
    const identity: string = foundationLockIdentity(path, mode)
    if (findFoundationLock(context.theme.value, path, mode)) return { ok: false, applied: [], skipped: [{ identity, reason: 'locked' }] }
    const themeId: string = context.activeThemeId.value
    const expectedRevision: number = context.revision.value
    const snapshot: ThemeStateCurrent = cloneTheme(context.theme.value)
    const record: ThemeLockRecord | null = await createFoundationLock(snapshot, path, mode, context.registry)
    if (!record) return { ok: false, applied: [], skipped: [{ identity, reason: 'unresolved' }], error: 'resolution-failed' }
    if (context.activeThemeId.value !== themeId || context.revision.value !== expectedRevision) return { ok: false, applied: [], skipped: [{ identity, reason: 'stale' }], error: 'conflict' }
    const candidate: ThemeStateCurrent = cloneTheme(context.theme.value)
    candidate.locks.entries = [...candidate.locks.entries, record]
    const committed: ThemeMutationResult | void = context.commitLockMetadata(candidate)
    if (committed !== undefined && !committed.ok) return { ok: false, applied: [], skipped: [{ identity, reason: 'invalid' }], error: 'invalid-operation' }
    return { ok: true, applied: [identity], skipped: [] }
  }

  function unlockFoundationValue(path: string, mode: ThemeMode): ThemeLockOperationResult {
    const identity: string = foundationLockIdentity(path, mode)
    if (!findFoundationLock(context.theme.value, path, mode)) return { ok: false, applied: [], skipped: [{ identity, reason: 'invalid' }], error: 'invalid-operation' }
    const candidate: ThemeStateCurrent = cloneTheme(context.theme.value)
    candidate.locks.entries = candidate.locks.entries.filter((entry: { identity: string }): boolean => entry.identity !== identity)
    const committed: ThemeMutationResult | void = context.commitLockMetadata(candidate)
    if (committed !== undefined && !committed.ok) return { ok: false, applied: [], skipped: [{ identity, reason: 'invalid' }], error: 'invalid-operation' }
    return { ok: true, applied: [identity], skipped: [] }
  }

  function setFoundationValue(path: string, value: string, mode: ThemeMode): ThemeLockOperationResult {
    const identity: string = foundationLockIdentity(path, mode)
    if (findFoundationLock(context.theme.value, path, mode)) return { ok: false, applied: [], skipped: [{ identity, reason: 'locked' }] }
    const candidate: ThemeStateCurrent = cloneTheme(context.theme.value)
    if (!setPath(candidate.foundations as unknown as Record<string, unknown>, `${path}.${mode}`, value) || !validateFoundationState(candidate, context.registry).valid) return { ok: false, applied: [], skipped: [{ identity, reason: 'invalid' }], error: 'invalid-operation' }
    const committed: ThemeMutationResult | void = context.commit?.(candidate)
    if (committed !== undefined && !committed.ok) return { ok: false, applied: [], skipped: [{ identity, reason: 'invalid' }], error: 'invalid-operation' }
    return { ok: true, applied: [identity], skipped: [] }
  }

  function resetFoundationValue(path: string, mode: ThemeMode): ThemeLockOperationResult {
    const identity: string = foundationLockIdentity(path, mode)
    if (findFoundationLock(context.theme.value, path, mode)) return { ok: false, applied: [], skipped: [{ identity, reason: 'locked' }] }
    context.resetFoundation(`${path}.${mode}`)
    return { ok: true, applied: [identity], skipped: [] }
  }

  function applyFoundationValues(changes: Array<{ path: string; mode: ThemeMode; value: string }>): ThemeLockOperationResult {
    let candidate: ThemeStateCurrent = cloneTheme(context.theme.value)
    const skipped: Array<{ identity: string; reason: 'locked' | 'invalid' }> = []
    const applied: string[] = []
    for (const change of changes) {
      const identity: string = foundationLockIdentity(change.path, change.mode)
      if (findFoundationLock(context.theme.value, change.path, change.mode)) { skipped.push({ identity, reason: 'locked' }); continue }
      const before: ThemeStateCurrent = cloneTheme(candidate)
      if (!setPath(candidate.foundations as unknown as Record<string, unknown>, `${change.path}.${change.mode}`, change.value) || !validateFoundationState(candidate, context.registry).valid) { candidate = before; skipped.push({ identity, reason: 'invalid' }); continue }
      applied.push(identity)
    }
    const committed: ThemeMutationResult | void = applied.length ? context.commit?.(candidate) : undefined
    if (committed !== undefined && !committed.ok) return { ok: false, applied: [], skipped: [...skipped, ...applied.map((identity: string): { identity: string; reason: 'invalid' } => ({ identity, reason: 'invalid' as const }))], error: 'invalid-operation' }
    const result: ThemeLockOperationResult = { ok: applied.length > 0 || skipped.length === 0, applied, skipped }
    context.publishMutationResult?.(result)
    return result
  }

  async function lockValue(identity: string): Promise<ThemeLockOperationResult> {
    const existing: ThemeLockRecord | undefined = context.theme.value.locks.entries.find((entry: ThemeLockRecord): boolean => entry.identity === identity)
    if (existing) return { ok: false, applied: [], skipped: [{ identity, reason: 'locked' }] }
    const themeId: string = context.activeThemeId.value
    const expectedRevision: number = context.revision.value
    const record: ThemeLockRecord | null = await createThemeLock(cloneTheme(context.theme.value), identity, context.registry)
    if (!record) return { ok: false, applied: [], skipped: [{ identity, reason: 'unresolved' }], error: 'resolution-failed' }
    if (context.activeThemeId.value !== themeId || context.revision.value !== expectedRevision) return { ok: false, applied: [], skipped: [{ identity, reason: 'stale' }], error: 'conflict' }
    const candidate: ThemeStateCurrent = cloneTheme(context.theme.value)
    candidate.locks.entries = [...candidate.locks.entries, record]
    const committed: ThemeMutationResult | void = context.commitLockMetadata(candidate)
    return committed === undefined || committed.ok ? { ok: true, applied: [identity], skipped: [] } : { ok: false, applied: [], skipped: [{ identity, reason: 'invalid' }], error: 'invalid-operation' }
  }

  function unlockValue(identity: string): ThemeLockOperationResult {
    if (!context.theme.value.locks.entries.some((entry: ThemeLockRecord): boolean => entry.identity === identity)) return { ok: false, applied: [], skipped: [{ identity, reason: 'invalid' }], error: 'invalid-operation' }
    const candidate: ThemeStateCurrent = cloneTheme(context.theme.value)
    candidate.locks.entries = candidate.locks.entries.filter((entry: ThemeLockRecord): boolean => entry.identity !== identity)
    return context.commitLockMetadata(candidate) ? { ok: true, applied: [identity], skipped: [] } : { ok: false, applied: [], skipped: [{ identity, reason: 'invalid' }], error: 'invalid-operation' }
  }

  return { lockFoundationValue, unlockFoundationValue, setFoundationValue, resetFoundationValue, applyFoundationValues, lockValue, unlockValue }
}
