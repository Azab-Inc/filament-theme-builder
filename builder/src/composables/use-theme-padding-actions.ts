import type { ThemeStoreContext } from '@/models/theme-store.model'
import type { PaddingMutation, PaddingReadRequest, PaddingResolutionRequest, PaddingRecord, PaddingEdge, PaddingReadResult, ResolvedPadding } from '@/models/padding.model'
import { readPadding, resolvePadding } from '@/utils/theme-resolver'
import { validatePaddingMutation } from '@/utils/padding-validation'
import { paddingRecordContext, samePaddingContext } from '@/utils/padding-identity'
import type { ThemePaddingActions } from '@/models/theme-padding-actions.model'
import type { ThemeStateCurrent } from '@/models/theme.model'

export function useThemePaddingActions({ theme, registry, commit = (candidate: ThemeStateCurrent): void => { theme.value = candidate } }: ThemeStoreContext): ThemePaddingActions {
  function setPadding(mutation: PaddingMutation & { operation: 'set' }): void {
    if (!validatePaddingMutation(mutation, theme.value, registry).valid) return
    const existing: PaddingRecord | undefined = theme.value.padding.find((record: PaddingRecord): boolean => samePaddingContext(paddingRecordContext(record), mutation.context))
    const next: PaddingRecord[] = theme.value.padding.filter((record: PaddingRecord): boolean => !samePaddingContext(paddingRecordContext(record), mutation.context))
    const edges: PaddingRecord['edges'] = { ...(existing?.edges ?? {}), ...(mutation.edges ?? {}) }
    next.push({ ...mutation.context, edges })
    commit({ ...theme.value, padding: next })
  }

  function resetPadding(mutation: PaddingMutation & { operation: 'reset' }): void {
    if (!validatePaddingMutation(mutation, theme.value, registry).valid) return
    const next: PaddingRecord[] = theme.value.padding.flatMap((record: PaddingRecord): PaddingRecord[] => {
      if (!samePaddingContext(paddingRecordContext(record), mutation.context)) return [record]
      const edges: PaddingRecord['edges'] = { ...record.edges }
      const resetEdges: PaddingEdge[] = mutation.resetEdges ?? []
      resetEdges.forEach((edge: PaddingEdge): void => { delete edges[edge] })
      return Object.keys(edges).length ? [{ ...record, edges }] : []
    })
    if (JSON.stringify(next) !== JSON.stringify(theme.value.padding)) commit({ ...theme.value, padding: next })
  }

  return {
    setPadding,
    resetPadding,
    readPadding: (request: PaddingReadRequest): PaddingReadResult => readPadding(theme.value, registry, request),
    resolvePadding: (request: PaddingResolutionRequest): ResolvedPadding => resolvePadding(theme.value, registry, request),
  }
}
