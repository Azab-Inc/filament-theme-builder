import { describe, expect, it } from 'vitest'

import { createThemeState, resetThemeStateTest } from './theme-state-test-helpers'
import { createDefaultThemeState } from '@/utils/foundation-defaults'
import { legacyRecoveryError, restoreLegacyTheme } from '@/utils/foundation-recovery'
import { recoverLegacyState } from '@/utils/theme-store-recovery'

const unsafeCustomCss: string = '/* </style><script>alert(1)</script> */ body { color: rgb(9, 9, 9); }'
const safeCustomCss: string = '.fi-btn { color: red; }'

function legacyPayload(schemaVersion: 3 | 4, customCss: string): Record<string, unknown> {
  const state: Record<string, unknown> = createDefaultThemeState() as unknown as Record<string, unknown>
  return { ...state, schemaVersion, customCss, rawOverrides: [] }
}

describe('custom CSS legacy recovery', (): void => {
  resetThemeStateTest()

  it.each([3, 4] as const)('rejects unsafe custom CSS in a schema %i legacy payload', (schemaVersion: 3 | 4): void => {
    const payload: Record<string, unknown> = legacyPayload(schemaVersion, unsafeCustomCss)

    expect(restoreLegacyTheme(payload)).toBeNull()
    expect(legacyRecoveryError(JSON.stringify(payload))).toMatch(/invalid|unsupported/i)
    expect(recoverLegacyState(payload)).toBeNull()
  })

  it.each([3, 4] as const)('still recovers a valid schema %i legacy payload', (schemaVersion: 3 | 4): void => {
    const payload: Record<string, unknown> = legacyPayload(schemaVersion, safeCustomCss)

    expect(restoreLegacyTheme(payload)?.customCss).toBe(safeCustomCss)
    expect(legacyRecoveryError(JSON.stringify(payload))).toBeNull()
    expect(recoverLegacyState(payload)?.customCss).toBe(safeCustomCss)
  })

  it('preserves archived bytes when unsafe legacy custom CSS cannot be restored', (): void => {
    const payload: Record<string, unknown> = legacyPayload(4, unsafeCustomCss)
    const foundations: Record<string, unknown> = { ...(payload.foundations as Record<string, unknown>) }
    delete foundations.provenanceVersion
    payload.foundations = foundations
    const archived: string = JSON.stringify(payload)
    localStorage.setItem('ftb-theme', archived)

    const store: ReturnType<typeof createThemeState> = createThemeState()

    expect(store.legacyRecoveryAvailable).toBe(true)
    expect(store.legacyRecoveryError).toMatch(/invalid|unsupported/i)
    expect(store.restoreLegacyRecovery()).toBe(false)
    expect(localStorage.getItem('ftb-theme-legacy-recovery')).toBe(archived)
  })
})
