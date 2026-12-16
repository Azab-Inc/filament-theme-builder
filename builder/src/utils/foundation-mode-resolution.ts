import type { FoundationState, ResolvedFoundation, ThemeMode } from '@/models/foundations.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { UserTokens } from '@/models/user-tokens.model'
import { resolveUserColorValue } from '@/utils/user-token-resolution'
import { applyFoundationLocks } from '@/utils/theme-locks'
import { selectMode } from '@/utils/theme-store-helpers'

export function resolveFoundationState(state: ThemeStateCurrent, mode: ThemeMode): FoundationState {
  const foundations: FoundationState = JSON.parse(JSON.stringify(state.foundations)) as FoundationState
  applyFoundationLocks(state, foundations, mode)
  resolveTokenValues(foundations, foundations.userTokens, mode)
  return foundations
}

export function resolveFoundationForMode(state: ThemeStateCurrent, mode: ThemeMode): ResolvedFoundation {
  const foundations: FoundationState = resolveFoundationState(state, mode)
  return {
    ...foundations,
    surfaces: selectMode(foundations.surfaces, mode, foundations, 'surfaces'),
    borders: selectMode(foundations.borders, mode, foundations, 'borders'),
    text: selectMode(foundations.text, mode, foundations, 'text'),
  }
}

function resolveTokenValues(value: unknown, tokens: UserTokens | undefined, mode: ThemeMode): void {
  if (!value || typeof value !== 'object') return
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (typeof child === 'string' && child.startsWith('user.')) (value as Record<string, unknown>)[key] = resolveUserColorValue(tokens, child, mode) ?? child
    else resolveTokenValues(child, tokens, mode)
  }
}
