import { describe, expect, it } from 'vitest'

import type { ContrastEvaluation } from '@/models/contrast-evaluation.model'
import type { ContrastGuidance } from '@/models/contrast-guidance.model'
import type { FoundationSurfaceName, FoundationTextName } from '@/models/foundations.model'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { analyzeFoundationContrast, analyzeThemeContrast } from '@/utils/foundation-contrast'
import { resolveFoundationForMode } from '@/utils/foundation-mode-resolution'
import { markExplicitPath } from '@/utils/foundation-provenance'

const surfaces: readonly FoundationSurfaceName[] = ['page', 'sidebar', 'topbar', 'card', 'elevated', 'input']
const foregrounds: readonly FoundationTextName[] = ['primary', 'muted', 'disabled']
const expectedIds: readonly string[] = foregrounds.flatMap((foreground: FoundationTextName): string[] => surfaces.map((surface: FoundationSurfaceName): string => `text.${foreground}-on-surface.${surface}`))

describe('foundation contrast guidance', (): void => {
  it('builds the approved 18-pair catalog per mode and 36 evaluations across both modes', (): void => {
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    const light: ContrastGuidance = analyzeThemeContrast(state, 'light')
    const dark: ContrastGuidance = analyzeThemeContrast(state, 'dark')

    expect(light.mode).toBe('light')
    expect(dark.mode).toBe('dark')
    expect(light.requirement).toEqual({ standard: 'wcag-aa-normal-text-guidance', minimumRatio: 4.5 })
    expect(light.pairs.map((pair: ContrastEvaluation): string => pair.id)).toEqual(expectedIds)
    expect(light.pairs).toHaveLength(18)
    expect(dark.pairs).toHaveLength(18)
    expect(light.pairs.length + dark.pairs.length).toBe(36)
    expect(light.pairs.filter((pair: ContrastEvaluation): boolean => pair.status !== 'exempt')).toHaveLength(12)
    expect(light.pairs.filter((pair: ContrastEvaluation): boolean => pair.status === 'exempt')).toHaveLength(6)
    expect(light.pairs.filter((pair: ContrastEvaluation): boolean => pair.foreground.name !== 'disabled').every((pair: ContrastEvaluation): boolean => pair.ratio !== null && pair.status !== 'cannot-evaluate')).toBe(true)
    expect(light.notice).toContain('AA normal-text guidance uses a 4.5:1 reference ratio')
    expect(light.notice).toContain('Disabled text rows are informational and exempt from normative AA failure guidance')
    expect(light.notice).toContain('Transparent, alpha-blended, or unresolved colors cannot be evaluated')
    expect(light.notice).toContain('does not certify the whole theme as accessible')
    expect(light.notice).toContain('semantic controls, raw overrides, custom CSS, and rendered states are excluded')
  })

  it('computes AA normal-text guidance and keeps disabled pairs exempt from normative failure', (): void => {
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    for (const surface of surfaces) state.foundations.surfaces[surface] = { light: '#ffffff', dark: '#000000' }
    state.foundations.text.primary = { light: '#000000', dark: '#ffffff' }
    state.foundations.text.muted = { light: '#999999', dark: '#999999' }
    state.foundations.text.disabled = { light: '#ffffff', dark: '#000000' }

    const light: ContrastGuidance = analyzeThemeContrast(state, 'light')
    const dark: ContrastGuidance = analyzeThemeContrast(state, 'dark')
    const primaryPage: ContrastEvaluation = light.pairs.find((pair: ContrastEvaluation): boolean => pair.id === 'text.primary-on-surface.page')!
    const mutedPage: ContrastEvaluation = light.pairs.find((pair: ContrastEvaluation): boolean => pair.id === 'text.muted-on-surface.page')!
    const disabledPage: ContrastEvaluation = light.pairs.find((pair: ContrastEvaluation): boolean => pair.id === 'text.disabled-on-surface.page')!
    const darkPrimaryPage: ContrastEvaluation = dark.pairs.find((pair: ContrastEvaluation): boolean => pair.id === 'text.primary-on-surface.page')!

    expect(primaryPage.ratio).toBeCloseTo(21, 3)
    expect(primaryPage.status).toBe('meets-guidance')
    expect(mutedPage.ratio).toBeCloseTo(2.849, 3)
    expect(mutedPage.status).toBe('below-guidance')
    expect(disabledPage.ratio).toBeCloseTo(1, 3)
    expect(disabledPage.status).toBe('exempt')
    expect(disabledPage.detail).toContain('Disabled text is informational and exempt from normative AA failure guidance')
    expect(darkPrimaryPage.ratio).toBeCloseTo(21, 3)
    expect(darkPrimaryPage.status).toBe('meets-guidance')
  })

  it('resolves foundation palette references, Tailwind references, user tokens, and raw oklch values', (): void => {
    const defaultState: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    const defaultLight: ContrastGuidance = analyzeThemeContrast(defaultState, 'light')
    expect(defaultLight.pairs.every((pair: ContrastEvaluation): boolean => pair.ratio !== null)).toBe(true)

    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    for (const surface of surfaces) state.foundations.surfaces[surface] = { light: '#000000', dark: '#000000' }
    state.foundations.text.primary = { light: 'var(--red-200)', dark: '#ffffff' }
    state.foundations.text.muted = { light: 'var(--color-red-200)', dark: '#ffffff' }
    const tailwind: ContrastGuidance = analyzeThemeContrast(state, 'light')
    const primaryPage: ContrastEvaluation = tailwind.pairs.find((pair: ContrastEvaluation): boolean => pair.id === 'text.primary-on-surface.page')!
    const mutedPage: ContrastEvaluation = tailwind.pairs.find((pair: ContrastEvaluation): boolean => pair.id === 'text.muted-on-surface.page')!
    expect(primaryPage.ratio).not.toBeNull()
    expect(primaryPage.ratio).toBeCloseTo(mutedPage.ratio!, 9)

    state.foundations.text.primary.light = 'oklch(62.8% 0.2577 29.23)'
    state.foundations.surfaces.page.light = '#ffffff'
    const rawOklch: ContrastGuidance = analyzeThemeContrast(state, 'light')
    const oklchPage: ContrastEvaluation = rawOklch.pairs.find((pair: ContrastEvaluation): boolean => pair.id === 'text.primary-on-surface.page')!
    expect(oklchPage.ratio).toBeCloseTo(3.998, 2)

    state.foundations.userTokens = { palettes: {}, colors: { ink: { light: '#000000', dark: '#ffffff' } } }
    state.foundations.text.primary.light = 'user.color.ink'
    const userToken: ContrastGuidance = analyzeThemeContrast(state, 'light')
    const tokenPage: ContrastEvaluation = userToken.pairs.find((pair: ContrastEvaluation): boolean => pair.id === 'text.primary-on-surface.page')!
    expect(tokenPage.ratio).toBeCloseTo(21, 3)
    expect(tokenPage.status).toBe('meets-guidance')
  })

  it('reports transparency, alpha, and unresolved colors as cannot evaluate rather than pass', (): void => {
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    for (const surface of surfaces) state.foundations.surfaces[surface] = { light: '#ffffff', dark: '#ffffff' }
    state.foundations.text.primary = { light: 'transparent', dark: '#ffffff' }
    state.foundations.text.muted = { light: '#00000080', dark: '#ffffff' }
    state.foundations.text.disabled = { light: 'user.color.missing', dark: '#ffffff' }

    const guidance: ContrastGuidance = analyzeThemeContrast(state, 'light')
    const primaryPage: ContrastEvaluation = guidance.pairs.find((pair: ContrastEvaluation): boolean => pair.id === 'text.primary-on-surface.page')!
    const mutedPage: ContrastEvaluation = guidance.pairs.find((pair: ContrastEvaluation): boolean => pair.id === 'text.muted-on-surface.page')!
    const disabledPage: ContrastEvaluation = guidance.pairs.find((pair: ContrastEvaluation): boolean => pair.id === 'text.disabled-on-surface.page')!

    expect(primaryPage).toMatchObject({ ratio: null, status: 'cannot-evaluate' })
    expect(mutedPage).toMatchObject({ ratio: null, status: 'cannot-evaluate' })
    expect(primaryPage.detail).toContain('Cannot evaluate')
    expect(disabledPage).toMatchObject({ ratio: null, status: 'exempt' })
    expect(disabledPage.detail).toContain('Disabled text is informational and exempt from normative AA failure guidance')
  })

  it('resolves mode inheritance and explicit dark overrides through the shared projection resolver', (): void => {
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    state.foundations.text.muted.light = '#111111'
    markExplicitPath(state.foundations, 'text.muted.light')
    expect(resolveFoundationForMode(state, 'dark').text.muted).toBe('#111111')
    state.foundations.text.muted.dark = '#eeeeee'
    markExplicitPath(state.foundations, 'text.muted.dark')
    expect(resolveFoundationForMode(state, 'light').text.muted).toBe('#111111')
    expect(resolveFoundationForMode(state, 'dark').text.muted).toBe('#eeeeee')
    expect(analyzeFoundationContrast(resolveFoundationForMode(state, 'light'), 'light').mode).toBe('light')
  })
})
