import { describe, expect, it, vi } from 'vitest'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { createThemeRegistry } from '@/registry/theme-registry'
import { buildThemeLockInventory } from '@/utils/theme-lock-inventory'
import { semanticLockIdentity } from '@/utils/theme-lock-adapters'
import * as validation from '@/utils/theme-validation'
import * as helpers from '@/utils/theme-store-helpers'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeLockInventoryEntry } from '@/models/theme-lock-inventory-entry.model'
import { guardThemeMutation } from '@/utils/theme-locks'

describe('semantic lock inventory batch resolution', (): void => {
  it('bounds validation work per guarded edit regardless of the override count', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const previous: ThemeStateCurrent = createDefaultCurrentThemeState()
    const validate: ReturnType<typeof vi.spyOn> = vi.spyOn(validation, 'validateThemeState')
    try {
      for (const controlId of ['point-radius', 'border-width', 'bar-border-radius', 'legend-box-width']) {
        const next: ThemeStateCurrent = structuredClone(previous)
        next.overrides.push({ targetId: 'dashboard.chart', controlId, scope: 'global', value: 5 })
        validate.mockClear()
        expect(guardThemeMutation(previous, next, registry, true).result.ok).toBe(true)
        // Previous and candidate snapshots, each with two independent modes.
        expect(validate.mock.calls.length).toBe(4)
        previous.overrides = next.overrides
      }
    } finally { validate.mockRestore() }
  })
  it('validates and snapshots once per mode rather than once per registry tuple', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    state.colors.primary = '#123456'
    state.foundations.palettes.primary.dark = { base: '#abcdef' }
    state.overrides = [{ targetId: 'dashboard.chart', controlId: 'point-radius', scope: 'global', value: 5, darkValue: 9 }]
    const before: string = JSON.stringify(state)
    const validate: ReturnType<typeof vi.spyOn> = vi.spyOn(validation, 'validateThemeState')
    const snapshot: ReturnType<typeof vi.spyOn> = vi.spyOn(helpers, 'toLegacyTheme')
    try {
      const entries: ThemeLockInventoryEntry[] = buildThemeLockInventory(state, createThemeRegistry())
      for (const [mode, radius, primary] of [['light', 5, '#123456'], ['dark', 9, '#abcdef']] as const) {
        const chart: string = semanticLockIdentity({ targetId: 'dashboard.chart', controlId: 'point-radius', scope: 'global' }, mode)
        const button: string = semanticLockIdentity({ targetId: 'button.primary', controlId: 'background', scope: 'global' }, mode)
        expect(entries.find((entry: ThemeLockInventoryEntry): boolean => entry.identity === chart)?.value).toBe(radius)
        expect(entries.find((entry: ThemeLockInventoryEntry): boolean => entry.identity === button)?.value).toBe(primary)
      }
      expect(JSON.stringify(state)).toBe(before)
      expect(validate.mock.calls.length).toBeLessThanOrEqual(2)
      expect(snapshot.mock.calls.length).toBeLessThanOrEqual(2)
    } finally { validate.mockRestore(); snapshot.mockRestore() }
  })

  it('does not resolve any semantic tuple from an invalid override collection', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    state.overrides = [{ targetId: 'dashboard.chart', controlId: 'point-radius', scope: 'global', value: -1 }]
    const entries: ThemeLockInventoryEntry[] = buildThemeLockInventory(state, createThemeRegistry())
    expect(entries.filter((entry: ThemeLockInventoryEntry): boolean => entry.category === 'semantic').every((entry: ThemeLockInventoryEntry): boolean => entry.resolution === 'unresolved')).toBe(true)
  })
})
