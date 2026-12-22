import { describe, expect, it } from 'vitest'
import { createThemeRegistry } from '@/registry/theme-registry'
import { validateThemeOverride } from '@/utils/theme-override-validation'
import { renderSemanticOverrides } from '@/utils/vanilla-css-export-semantic-overrides'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { parseThemeRelayIntent, applyThemeRelayIntent } from '@/utils/theme-relay-intent'
import { buildThemeRelayDiscovery } from '@/utils/theme-relay-discovery'
import { readThemeRelayTarget } from '@/utils/theme-relay-read'
import { createThemeState, resetThemeStateTest } from './theme-state-test-helpers'
import type { ThemeStateCurrent, ThemeValue } from '@/models/theme.model'

const chartMappings: readonly (readonly [string, string, string, ThemeValue])[] = [
  ['background', '.fi-wi-chart-bg-color', 'color', '#123456'],
  ['border-color', '.fi-wi-chart-border-color', 'color', '#123456'],
  ['grid-color', '.fi-wi-chart-grid-color', 'color', '#123456'],
  ['color', '.fi-wi-chart-text-color', 'color', '#123456'],
  ['tooltip-background', '.fi-wi-chart-tooltip-bg-color', 'color', '#123456'],
  ['tooltip-color', '.fi-wi-chart-tooltip-text-color', 'color', '#123456'],
  ['tooltip-border-color', '.fi-wi-chart-tooltip-border-color', 'color', '#123456'],
  ...(['border-width', 'line-tension', 'point-radius', 'point-style', 'bar-border-radius', 'legend-box-width', 'legend-border-radius', 'tooltip-corner-radius', 'tooltip-border-width'] as const).map((id: string): readonly [string, string, string, ThemeValue] => [id, '.fi-wi-chart', `--chart-${id}`, id === 'point-style' ? 'triangle' : 0.75]),
]
const sparklineMappings: readonly (readonly [string, string, string, ThemeValue])[] = [
  ['background', '.fi-wi-stats-overview-stat-chart-bg-color', 'color', '#123456'],
  ['border-color', '.fi-wi-stats-overview-stat-chart-border-color', 'color', '#123456'],
  ['border-width', '.fi-wi-stats-overview-stat-chart', '--stat-chart-border-width', 3],
  ['line-tension', '.fi-wi-stats-overview-stat-chart', '--stat-chart-line-tension', 0.75],
  ['fill', '.fi-wi-stats-overview-stat-chart', '--stat-chart-fill', 'none'],
]

describe('chart CSS appearance domain', (): void => {
  resetThemeStateTest()
  for (const [targetId, mappings] of [['dashboard.chart', chartMappings], ['dashboard.stats.sparkline', sparklineMappings]] as const) {
    it.each(mappings)(`${targetId}.%s maps to a verified native property`, (controlId: string, selector: string, property: string, value: ThemeValue): void => {
      const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
      const state: ThemeStateCurrent = createDefaultCurrentThemeState()
      state.overrides = [{ targetId, controlId, scope: 'global', value, darkValue: typeof value === 'number' ? 0 : value }]
      expect(validateThemeOverride(state.overrides[0]!, registry).valid).toBe(true)
      const errors: string[] = []
      const css: string = renderSemanticOverrides(state, errors)
      expect(errors).toEqual([])
      expect(css).toContain(`${selector} { ${property}: ${value} !important; }`)
      if (typeof value === 'number') expect(css).toContain(`${property}: 0 !important`)
      expect(css).not.toMatch(/dataset|chart-type/)
    })
  }
  it('rejects invalid numbers and keywords rather than accepting arbitrary CSS', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    for (const value of [-1, 1.01, Infinity, NaN, '0.5', 'var(--anything)']) {
      expect(validateThemeOverride({ targetId: 'dashboard.chart', controlId: 'line-tension', scope: 'global', value }, registry).valid).toBe(false)
    }
    expect(validateThemeOverride({ targetId: 'dashboard.chart', controlId: 'point-style', scope: 'global', value: 'url(evil)' }, registry).valid).toBe(false)
    expect(validateThemeOverride({ targetId: 'dashboard.stats.sparkline', controlId: 'fill', scope: 'global', value: 'arbitrary' }, registry).valid).toBe(false)
  })
  it('discovers and applies numeric MCP intents through the canonical domain', (): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const target: { kind: 'semantic'; targetId: string; controlId: string; scope: 'global' } = { kind: 'semantic', targetId: 'dashboard.chart', controlId: 'line-tension', scope: 'global' }
    expect(buildThemeRelayDiscovery(registry).semantic_targets).toEqual(expect.arrayContaining([expect.objectContaining({ target, type: 'number' })]))
    const intent: NonNullable<ReturnType<typeof parseThemeRelayIntent>> = parseThemeRelayIntent(JSON.stringify({ kind: 'theme-intent', schemaVersion: 1, action: 'set', target, mode: 'dark', value: 0.75 }), registry)!
    expect(intent).not.toBeNull()
    const state: ThemeStateCurrent = applyThemeRelayIntent(createDefaultCurrentThemeState(), intent, registry)
    expect(readThemeRelayTarget(state, { ...intent, action: 'read' }, registry, 'theme', 1).effective).toBe(0.75)
  })
  it('keeps numeric modes sparse through reset, history and canonical JSON', (): void => {
    const store: ReturnType<typeof createThemeState> = createThemeState()
    const target: { targetId: string; controlId: string } = { targetId: 'dashboard.chart', controlId: 'line-tension' }
    store.setOverride({ ...target, scope: 'global', value: 0.25 })
    store.setOverride({ ...target, scope: 'global', value: 0.75, mode: 'dark' })
    expect(store.resolve({ ...target, mode: 'light' })).toMatchObject({ value: 0.25 })
    expect(store.resolve({ ...target, mode: 'dark' })).toMatchObject({ value: 0.75 })
    store.resetOverride({ ...target, mode: 'dark' })
    expect(store.resolve({ ...target, mode: 'dark' })).toMatchObject({ value: 0.25 })
    store.undo()
    expect(store.resolve({ ...target, mode: 'dark' })).toMatchObject({ value: 0.75 })
    store.redo()
    expect(JSON.parse(JSON.stringify(store.theme)).overrides).toEqual([expect.objectContaining({ value: 0.25 })])
    store.resetOverride(target)
    expect(store.resolve(target)).toMatchObject({ value: 0, source: 'registry-default' })
  }, 30_000)
})
