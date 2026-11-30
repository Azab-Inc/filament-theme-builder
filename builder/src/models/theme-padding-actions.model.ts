import type { PaddingMutation, PaddingReadRequest, PaddingReadResult, PaddingResolutionRequest, ResolvedPadding } from '@/models/padding.model'

export type ThemePaddingActions = {
  setPadding: (mutation: PaddingMutation & { operation: 'set' }) => void
  resetPadding: (mutation: PaddingMutation & { operation: 'reset' }) => void
  readPadding: (request: PaddingReadRequest) => PaddingReadResult
  resolvePadding: (request: PaddingResolutionRequest) => ResolvedPadding
}
