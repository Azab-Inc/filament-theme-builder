import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { CHART_APPEARANCE_CONTROLS, chartControlApplies, NATIVE_CHART_TYPES } from '@/registry/chart-appearance-catalog'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { serializeCanonicalTheme, deserializeTheme } from '@/utils/theme-serialization'
import { createThemeRegistry } from '@/registry/theme-registry'
import type { ChartAppearanceControl } from '@/models/chart-appearance-control.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { applyThemeRelayIntent } from '@/utils/theme-relay-intent'
import { resolveThemeValue } from '@/utils/theme-resolver'
import type { ModeLinkTarget } from '@/models/mode-link-target.model'

describe('finite native chart control catalog', (): void => {
  it('pins all 21 CSS mechanisms to installed Filament and the preview copy', (): void => {
    expect(CHART_APPEARANCE_CONTROLS).toHaveLength(21)
    expect(new Set(CHART_APPEARANCE_CONTROLS.map((control: ChartAppearanceControl): string => `${control.targetId}:${control.id}`)).size).toBe(21)
    const root: string = resolve(process.cwd(), '..')
    expect(readFileSync(resolve(root, 'demo/resources/theme-registry/filament-chart-controls.json'), 'utf8')).toBe(readFileSync(resolve(root, 'builder/src/registry/filament-chart-controls.json'), 'utf8'))
    for (const control of CHART_APPEARANCE_CONTROLS) {
      const sparkline: boolean = control.targetId === 'dashboard.stats.sparkline'
      const source: string = readFileSync(resolve(root, `demo/vendor/filament/widgets/resources/${control.type === 'color' ? 'views/' + (sparkline ? 'stats-overview-widget/stat.blade.php' : 'chart-widget.blade.php') : 'js/components/' + (sparkline ? 'stats-overview/stat/chart.js' : 'chart.js')}`), 'utf8')
      expect(source).toContain(control.type === 'color' ? control.selector.slice(1) : control.property)
      if (control.defaultValue !== undefined) expect(source).toContain(`'${control.property}', ${typeof control.defaultValue === 'string' ? `'${control.defaultValue}'` : control.defaultValue})`)
    }
  })
  it.each(NATIVE_CHART_TYPES)('exposes only applicable geometry for native %s', (type: string): void => {
    for (const control of CHART_APPEARANCE_CONTROLS) {
      const expected: boolean = control.id === 'bar-border-radius' ? type === 'bar'
        : control.targetId === 'dashboard.chart' && ['line-tension', 'point-radius', 'point-style'].includes(control.id) ? ['line', 'radar', 'scatter'].includes(type) : true
      expect(chartControlApplies(control, type), control.label).toBe(expected)
    }
  })
  it('keeps canonical import/export lossless for every control and both modes', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    state.overrides = CHART_APPEARANCE_CONTROLS.map((control: ChartAppearanceControl): ThemeStateCurrent['overrides'][number] => ({ targetId: control.targetId, controlId: control.id, scope: 'global', value: control.defaultValue ?? '#123456', darkValue: control.type === 'color' ? '#aabbcc' : control.defaultValue }))
    const canonical: ThemeStateCurrent = serializeCanonicalTheme(state)
    const result: ReturnType<typeof deserializeTheme> = deserializeTheme(JSON.stringify(canonical), createThemeRegistry())
    expect(result.valid).toBe(true)
    if (result.valid) expect(result.state.overrides).toEqual(state.overrides)
  })
  it.each(CHART_APPEARANCE_CONTROLS)('isolates and resets both mode values for $label', (control: ChartAppearanceControl): void => {
    const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
    const target: ModeLinkTarget = { kind: 'semantic', targetId: control.targetId, controlId: control.id, scope: 'global' }
    const lightValue: string | number = control.type === 'color' ? '#123456' : control.type === 'number' ? 0.25 : control.keywords![0]!
    const darkValue: string | number = control.type === 'color' ? '#aabbcc' : control.type === 'number' ? 0.75 : control.keywords![control.keywords!.length - 1]!
    const light: ThemeStateCurrent = applyThemeRelayIntent(createDefaultCurrentThemeState(), { schemaVersion: 1, kind: 'theme-intent', action: 'set', target, mode: 'light', value: lightValue }, registry)
    const split: ThemeStateCurrent = applyThemeRelayIntent(light, { schemaVersion: 1, kind: 'theme-intent', action: 'set', target, mode: 'dark', value: darkValue }, registry)
    expect(resolveThemeValue(split, registry, { targetId: control.targetId, controlId: control.id, mode: 'light' })).toMatchObject({ value: lightValue })
    expect(resolveThemeValue(split, registry, { targetId: control.targetId, controlId: control.id, mode: 'dark' })).toMatchObject({ value: darkValue })
    const reset: ThemeStateCurrent = applyThemeRelayIntent(split, { schemaVersion: 1, kind: 'theme-intent', action: 'reset', target, mode: 'light' }, registry)
    expect(resolveThemeValue(reset, registry, { targetId: control.targetId, controlId: control.id, mode: 'dark' })).toMatchObject({ value: darkValue })
    expect(reset.overrides).toEqual([{ targetId: control.targetId, controlId: control.id, scope: 'global', darkValue }])
    const native: ThemeStateCurrent = applyThemeRelayIntent(reset, { schemaVersion: 1, kind: 'theme-intent', action: 'reset', target, mode: 'dark' }, registry)
    expect(native.overrides).toEqual([])
  })
})
