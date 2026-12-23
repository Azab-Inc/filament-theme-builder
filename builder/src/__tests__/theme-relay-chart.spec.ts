import { describe, expect, it } from 'vitest'
import { createThemeRegistry } from '@/registry/theme-registry'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { applyThemeRelayIntent, parseThemeRelayIntent } from '@/utils/theme-relay-intent'
import { buildThemeRelayDiscovery } from '@/utils/theme-relay-discovery'
import { readThemeRelayTarget } from '@/utils/theme-relay-read'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeRelayIntent } from '@/models/theme-relay-intent.model'

const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()

function parse(value: unknown): ThemeRelayIntent | null {
  return parseThemeRelayIntent(JSON.stringify(value), registry)
}

describe('chart renderer MCP relay targets', (): void => {
  it('advertises bounded chart keys, types, series fields and exact target shapes', (): void => {
    const discovery: { chart_targets?: Record<string, unknown> } = buildThemeRelayDiscovery(registry) as { chart_targets?: Record<string, unknown> }
    expect(discovery.chart_targets).toMatchObject({
      types: ['line', 'bar', 'pie', 'doughnut', 'polarArea', 'radar', 'scatter', 'bubble'],
      color_fields: ['background', 'border', 'pointBackground', 'pointBorder', 'hoverBackground', 'hoverBorder'],
      modes: ['light', 'dark'],
      actions: ['read', 'preview', 'set', 'reset'],
      requires_generated_integration: true,
      type_target: { kind: 'chart', chartKey: '<chart-key>', property: 'type' },
      series_target: { kind: 'chart', chartKey: '<chart-key>', property: 'series', seriesIndex: '<zero-based index>', field: '<color field>' },
    })
    expect(discovery.chart_targets?.keys).toEqual(expect.arrayContaining([
      expect.objectContaining({ chartKey: 'revenue-orders', label: 'Revenue and orders', series: expect.arrayContaining([expect.objectContaining({ seriesIndex: 0, label: 'Revenue (cents)' })]) }),
    ]))
  })

  it('parses and applies chart type and series intents with independent modes, reset and read', (): void => {
    const initial: ThemeStateCurrent = createDefaultCurrentThemeState()
    const typeTarget: { kind: 'chart'; chartKey: string; property: 'type' } = { kind: 'chart', chartKey: 'appearance-line', property: 'type' }
    const seriesTarget: { kind: 'chart'; chartKey: string; property: 'series'; seriesIndex: number; field: 'background' } = { kind: 'chart', chartKey: 'appearance-line', property: 'series', seriesIndex: 0, field: 'background' }
    const typeSet: ThemeRelayIntent = parse({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: typeTarget, value: 'bar' })!
    expect(typeSet).not.toBeNull()
    expect(parse({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: typeTarget, value: 'area' })).toBeNull()
    expect(parse({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: typeTarget, value: 'bar', mode: 'light' })).toBeNull()
    const afterType: ThemeStateCurrent = applyThemeRelayIntent(initial, typeSet, registry)
    expect(afterType.charts['appearance-line']?.type).toBe('bar')
    expect(readThemeRelayTarget(afterType, { ...typeSet, action: 'read' }, registry, 'theme-1', 1)).toMatchObject({ mode: 'shared', effective: 'bar', provenance: 'explicit' })

    const lightSet: ThemeRelayIntent = parse({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: seriesTarget, mode: 'light', value: '#d97706' })!
    const darkSet: ThemeRelayIntent = parse({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: seriesTarget, mode: 'dark', value: 'rgba(251, 191, 36, 0.5)' })!
    expect(parse({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: seriesTarget, mode: 'light', value: 'var(--red)' })).toBeNull()
    expect(parse({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { ...seriesTarget, seriesIndex: 32 }, mode: 'light', value: '#d97706' })).toBeNull()
    expect(parse({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { ...seriesTarget, field: 'color' }, mode: 'light', value: '#d97706' })).toBeNull()
    expect(parse({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { ...seriesTarget, chartKey: 'Bad Key' }, mode: 'light', value: '#d97706' })).toBeNull()
    expect(parse({ schemaVersion: 1, kind: 'theme-intent', action: 'set', target: { kind: 'chart', chartKey: 'appearance-line', property: 'series', field: 'background' }, mode: 'light', value: '#d97706' })).toBeNull()

    const light: ThemeStateCurrent = applyThemeRelayIntent(afterType, lightSet, registry)
    const split: ThemeStateCurrent = applyThemeRelayIntent(light, darkSet, registry)
    expect(readThemeRelayTarget(split, { ...lightSet, action: 'read' }, registry, 'theme-1', 2)).toMatchObject({ mode: 'light', effective: '#d97706', provenance: 'explicit' })
    expect(readThemeRelayTarget(split, { ...darkSet, action: 'read' }, registry, 'theme-1', 2)).toMatchObject({ mode: 'dark', effective: 'rgba(251, 191, 36, 0.5)', provenance: 'explicit' })
    expect(split.charts['appearance-line']?.type).toBe('bar')

    const darkReset: ThemeRelayIntent = parse({ schemaVersion: 1, kind: 'theme-intent', action: 'reset', target: seriesTarget, mode: 'dark' })!
    const reset: ThemeStateCurrent = applyThemeRelayIntent(split, darkReset, registry)
    expect(readThemeRelayTarget(reset, { ...darkSet, action: 'read' }, registry, 'theme-1', 3)).toMatchObject({ mode: 'dark', effective: '#d97706', provenance: 'explicit' })
    expect(reset.charts['appearance-line']?.series?.['0']?.dark).toBeUndefined()
    expect(reset.charts['appearance-line']?.series?.['0']?.light?.background).toBe('#d97706')
    expect(parse({ schemaVersion: 1, kind: 'theme-intent', action: 'reset', target: typeTarget, value: 'bar' })).toBeNull()
    const typeReset: ThemeRelayIntent = parse({ schemaVersion: 1, kind: 'theme-intent', action: 'reset', target: typeTarget })!
    const cleared: ThemeStateCurrent = applyThemeRelayIntent(reset, typeReset, registry)
    expect(cleared.charts['appearance-line']?.type).toBeUndefined()
    expect(cleared.charts['appearance-line']?.series?.['0']?.light?.background).toBe('#d97706')
    expect((): ThemeStateCurrent => applyThemeRelayIntent(initial, typeReset, registry)).toThrow('unchanged')
  })
})
