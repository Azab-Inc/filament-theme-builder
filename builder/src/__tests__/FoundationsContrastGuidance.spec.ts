import { describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'

import FoundationsContrastGuidance from '@/components/FoundationsContrastGuidance.vue'
import type { ContrastGuidance } from '@/models/contrast-guidance.model'
import type { FoundationSurfaceName } from '@/models/foundations.model'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { analyzeFoundationContrast } from '@/utils/foundation-contrast'
import { resolveFoundationForMode } from '@/utils/foundation-mode-resolution'

const surfaces: readonly FoundationSurfaceName[] = ['page', 'sidebar', 'topbar', 'card', 'elevated', 'input']

describe('FoundationsContrastGuidance', (): void => {
  it('renders labeled pair statuses, ratios, exemption context, and the non-certification notice', (): void => {
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    for (const surface of surfaces) state.foundations.surfaces[surface] = { light: '#ffffff', dark: '#000000' }
    state.foundations.text.primary = { light: '#000000', dark: '#ffffff' }
    state.foundations.text.muted = { light: '#999999', dark: '#999999' }
    state.foundations.text.disabled = { light: '#ffffff', dark: '#000000' }
    const guidance: ContrastGuidance = analyzeFoundationContrast(resolveFoundationForMode(state, 'light'), 'light')
    const wrapper: VueWrapper = mount(FoundationsContrastGuidance, { props: { guidance } })

    expect(wrapper.element.tagName).toBe('FIELDSET')
    expect(wrapper.get('legend').text()).toBe('Contrast guidance')
    expect(wrapper.get('ul').attributes('aria-label')).toBe('Foundation contrast guidance for light mode')
    expect(wrapper.findAll('[data-contrast-pair]')).toHaveLength(18)
    expect(wrapper.get('[data-contrast-guidance]').attributes('data-contrast-mode')).toBe('light')

    const primaryRow: ReturnType<VueWrapper['get']> = wrapper.get('[data-contrast-pair="text.primary-on-surface.page"]')
    expect(primaryRow.attributes('data-contrast-status')).toBe('meets-guidance')
    expect(primaryRow.text()).toContain('Primary text')
    expect(primaryRow.text()).toContain('Page')
    expect(primaryRow.text()).toContain('21.00:1')
    expect(primaryRow.text()).toContain('Meets 4.5:1 guidance')

    const mutedRow: ReturnType<VueWrapper['get']> = wrapper.get('[data-contrast-pair="text.muted-on-surface.page"]')
    expect(mutedRow.attributes('data-contrast-status')).toBe('below-guidance')
    expect(mutedRow.text()).toContain('Muted text')
    expect(mutedRow.text()).toContain('2.85:1')
    expect(mutedRow.text()).toContain('Below 4.5:1 guidance')

    const disabledRow: ReturnType<VueWrapper['get']> = wrapper.get('[data-contrast-pair="text.disabled-on-surface.page"]')
    expect(disabledRow.attributes('data-contrast-status')).toBe('exempt')
    expect(disabledRow.text()).toContain('Disabled text')
    expect(disabledRow.text()).toContain('1.00:1 (informational)')
    expect(disabledRow.text()).toContain('Exempt (disabled text)')
    expect(disabledRow.text()).toContain('Disabled text is informational and exempt from normative AA failure guidance')
    expect(disabledRow.text()).not.toContain('Below 4.5:1 guidance')

    const text: string = wrapper.get('[data-contrast-guidance]').text()
    expect(text).toContain('AA normal-text guidance uses a 4.5:1 reference ratio')
    expect(text).toContain('Transparent, alpha-blended, or unresolved colors cannot be evaluated')
    expect(text).toContain('does not certify the whole theme as accessible')
    expect(text).toContain('semantic controls, raw overrides, custom CSS, and rendered states are excluded')
  })

  it('shows an unavailable ratio and cannot-evaluate status for unresolved or transparent values', (): void => {
    const state: ReturnType<typeof createDefaultCurrentThemeState> = createDefaultCurrentThemeState()
    for (const surface of surfaces) state.foundations.surfaces[surface] = { light: '#ffffff', dark: '#ffffff' }
    state.foundations.text.muted.light = 'transparent'
    const guidance: ContrastGuidance = analyzeFoundationContrast(resolveFoundationForMode(state, 'light'), 'light')
    const wrapper: VueWrapper = mount(FoundationsContrastGuidance, { props: { guidance } })
    const mutedRow: ReturnType<VueWrapper['get']> = wrapper.get('[data-contrast-pair="text.muted-on-surface.page"]')

    expect(mutedRow.attributes('data-contrast-status')).toBe('cannot-evaluate')
    expect(mutedRow.text()).toContain('Cannot evaluate')
    expect(mutedRow.text()).toContain('Unavailable')
    expect(mutedRow.text()).toContain('Cannot evaluate: a transparent, alpha-blended, or unresolved color is used.')
  })
})
