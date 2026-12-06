import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { ThemeRelayIntent } from '@/models/theme-relay-intent.model'
import type { ThemeStoreContext } from '@/models/theme-store.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeMutationResult } from '@/models/theme-mutation-result.model'
import { applyThemeRelayIntent } from '@/utils/theme-relay-intent'
import { resolveThemeLockSnapshot } from '@/utils/theme-lock-adapters'

export function useThemeRelayIntentApplication(context: ThemeStoreContext, registry: FilamentRegistry): { applyRelayIntent: (intent: ThemeRelayIntent) => { ok: true } | { ok: false; error: string } } {
  const applyRelayIntent: (intent: ThemeRelayIntent) => { ok: true } | { ok: false; error: string } = (intent: ThemeRelayIntent): { ok: true } | { ok: false; error: string } => {
    try {
      const before: string = JSON.stringify(context.theme.value)
       const candidate: ReturnType<typeof applyThemeRelayIntent> = applyThemeRelayIntent(JSON.parse(before) as typeof context.theme.value, intent, registry)
       const commit: ThemeStoreContext['commit'] = intent.action === 'lock' || intent.action === 'unlock' ? (context.commitLockMetadata ?? context.commit) : context.commit
       const mutation: ReturnType<NonNullable<ThemeStoreContext['commit']>> = commit?.(candidate)
       if ((intent.action === 'lock' || intent.action === 'unlock') && mutation?.ok && intent.target.kind === 'lock') {
         context.publishMutationResult?.({ ok: true, applied: [intent.target.identity], skipped: [] })
       }
        if (intent.action === 'apply-values' && intent.target.kind === 'values' && mutation) {
           const beforeState: ThemeStateCurrent = JSON.parse(before) as ThemeStateCurrent
           const locked: ThemeMutationResult['skipped'] = intent.target.changes.filter(({ identity }: Extract<ThemeRelayIntent['target'], { kind: 'values' }>['changes'][number]): boolean => beforeState.locks.entries.some((entry: ThemeStateCurrent['locks']['entries'][number]): boolean => entry.identity === identity)).map(({ identity }: Extract<ThemeRelayIntent['target'], { kind: 'values' }>['changes'][number]): ThemeMutationResult['skipped'][number] => ({ identity, reason: 'locked' }))
            const skipped: ThemeMutationResult['skipped'] = [...mutation.skipped, ...locked].sort((left: ThemeMutationResult['skipped'][number], right: ThemeMutationResult['skipped'][number]): number => left.identity.localeCompare(right.identity))
           const effectiveDiff: NonNullable<ThemeMutationResult['effectiveDiff']> = intent.target.changes.slice(0, 256).map(({ identity }: Extract<ThemeRelayIntent['target'], { kind: 'values' }>['changes'][number]): NonNullable<ThemeMutationResult['effectiveDiff']>[number] => ({ identity, before: resolveThemeLockSnapshot(beforeState, identity, registry)?.value ?? null, after: resolveThemeLockSnapshot(candidate, identity, registry)?.value ?? null }))
           context.publishMutationResult?.({ ...mutation, ok: mutation.applied.length > 0, skipped, effectiveDiff })
        }
        if (intent.action === 'apply-values' && mutation) return { ok: true }
       return JSON.stringify(context.theme.value) === before ? { ok: false, error: 'unchanged' } : { ok: true }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'invalid_intent' }
    }
  }

  return { applyRelayIntent }
}
