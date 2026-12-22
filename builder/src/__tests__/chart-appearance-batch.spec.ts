import { describe, expect, it } from 'vitest'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { applyThemeRelayIntent } from '@/utils/theme-relay-intent'
import { createThemeRegistry } from '@/registry/theme-registry'
import { semanticLockIdentity } from '@/utils/theme-lock-adapters'
import type { ThemeStateCurrent } from '@/models/theme.model'

describe('chart typed batch constraints', (): void => {
  it('rejects out-of-range semantic geometry before batch application', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    const identity: string = semanticLockIdentity({ targetId: 'dashboard.chart', controlId: 'line-tension', scope: 'global' }, 'light')
    expect((): void => { applyThemeRelayIntent(state, { schemaVersion: 1, kind: 'theme-intent', action: 'apply-values', target: { kind: 'values', changes: [{ identity, value: 2 }] } }, createThemeRegistry()) }).toThrow('invalid_operation')
    expect(state.overrides).toEqual([])
  })
})
