import { describe, expect, it, vi } from 'vitest'

import {
  createThemeState,
  invalidExternalOverride,
  primaryButtonVariantOverride,
  primaryButtonVariantRequest,
  resetThemeStateTest,
  readActiveThemeState,
} from './theme-state-test-helpers'

describe('theme state overrides', () => {
  resetThemeStateTest()

  it('uses the canonical primary color for component, variant, and state resolution without overrides', () => {
    const store = createThemeState()
    store.setPrimaryColor('#0f766e')

    for (const request of [
      { targetId: 'button.primary', controlId: 'background', componentId: 'button' },
      { targetId: 'button.primary', controlId: 'background', componentId: 'button', variantId: 'primary' },
      { targetId: 'button.primary', controlId: 'background', componentId: 'button', variantId: 'primary', stateId: 'hover' },
    ]) {
      expect(store.resolve(request)).toEqual({ status: 'resolved', value: '#0f766e', source: 'global' })
    }
  })

  it('rejects duplicate persisted override identities instead of applying either value', () => {
    localStorage.setItem('ftb-theme', JSON.stringify({
      schemaVersion: 2,
      colors: { primary: '#6366f1' },
      overrides: [primaryButtonVariantOverride, { ...primaryButtonVariantOverride, value: '#dc2626' }],
    }))

    expect(createThemeState().theme.schemaVersion).toBe(10)
    expect(createThemeState().theme.colors.primary).toBe('#6366f1')
    expect(createThemeState().theme.overrides).toEqual([])
  })

  it('stores Inherit as absence and reset removes only the selected override', () => {
    const store = createThemeState()
    store.setOverride(primaryButtonVariantOverride)
    store.resetOverride(primaryButtonVariantRequest)
    expect(store.theme.overrides).not.toContainEqual(primaryButtonVariantOverride)
    expect(store.resolve(primaryButtonVariantRequest)).toMatchObject({ source: 'global' })
  })

  it('records one sparse edit/reset as one undoable state change and restores exact absence', () => {
    const store = createThemeState()
    store.setOverride(primaryButtonVariantOverride)
    store.resetOverride(primaryButtonVariantRequest)
    store.undo()
    expect(store.theme.overrides).toContainEqual(primaryButtonVariantOverride)
    store.redo()
    expect(store.theme.overrides).not.toContainEqual(primaryButtonVariantOverride)
  })

  it('persists sparse overrides but never persists resolved inherited copies', () => {
    vi.useFakeTimers()
    const store = createThemeState()
    store.setOverride({
      targetId: 'button.primary',
      controlId: 'background',
      scope: 'variant',
      componentId: 'button',
      variantId: 'primary',
      value: '#4f46e5',
    })
    vi.advanceTimersByTime(300)
    const persisted = readActiveThemeState() as { overrides: unknown; foundations: { palettes: { primary: { shades?: unknown } } } }
    expect(persisted.overrides).toEqual(store.theme.overrides)
    expect(persisted.foundations.palettes.primary.shades).toEqual(store.theme.foundations.palettes.primary.shades)
    expect(persisted.overrides).not.toContainEqual(expect.objectContaining({ scope: 'state', value: '#4f46e5' }))
  })

  it('persists transparent, keeps it distinct from inheritance, and resets back to inherited value', () => {
    vi.useFakeTimers()
    const store = createThemeState()
    const request = { targetId: 'button.primary', controlId: 'background' }
    store.setOverride({ ...request, scope: 'global', value: 'transparent' })
    expect(store.resolve(request)).toMatchObject({ value: 'transparent', source: 'global' })
    vi.advanceTimersByTime(300)
    expect(readActiveThemeState()).toEqual(expect.objectContaining({ overrides: [expect.objectContaining({ value: 'transparent' })] }))
    store.resetOverride(request)
    expect(store.resolve(request)).toMatchObject({ source: 'global', value: expect.not.stringMatching(/^transparent$/) })
    expect(store.theme.overrides).toEqual([])
  })

  it('ignores invalid persisted overrides and leaves editing usable', () => {
    localStorage.setItem('ftb-theme', JSON.stringify({ schemaVersion: 2, colors: { primary: '#6366f1' }, overrides: [invalidExternalOverride] }))
    const store = createThemeState()
    expect(store.theme.overrides).toEqual([])
    expect(() => store.setPrimaryColor('#0f766e')).not.toThrow()
  })

  it('mutates sparse padding atomically, supports reset inheritance, and records one undo step', () => {
    vi.useFakeTimers()
    const store = createThemeState()
    store.setPadding({ operation: 'set', context: { scope: 'component', targetId: 'forms.input' }, edges: { top: 0, right: '2px' } })
    expect(store.theme.padding).toEqual([{ scope: 'component', targetId: 'forms.input', edges: { top: 0, right: '2px' } }])
    vi.advanceTimersByTime(300)
    expect((readActiveThemeState() as { padding: unknown[] }).padding).toEqual(store.theme.padding)
    store.resetPadding({ operation: 'reset', context: { scope: 'component', targetId: 'forms.input' }, resetEdges: ['top'] })
    expect(store.theme.padding[0]?.edges).toEqual({ right: '2px' })
    store.undo()
    expect(store.theme.padding[0]?.edges).toEqual({ top: 0, right: '2px' })
    store.redo()
    expect(store.theme.padding[0]?.edges).toEqual({ right: '2px' })
  })
})
