import { describe, expect, it } from 'vitest'
import { compile } from 'tailwindcss'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { exportVanillaCss } from '@/utils/vanilla-css-export'
import { exportThemeCss } from '@/utils/theme-css-export'
import type { ThemeStateCurrent } from '@/models/theme.model'

describe('shared CSS export syntax and strategy', (): void => {
  it('keeps vanilla Minimal as the exact legacy default', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.overrides = [{ targetId: 'dashboard.chart', controlId: 'line-tension', scope: 'global', value: 0.25, darkValue: 0.75 }]
    expect(exportThemeCss(theme)).toEqual({ ...exportVanillaCss(theme), warnings: [] })
  })

  it('materializes inherited configured variant/state values without mutating provenance or the other mode', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.overrides = [{ targetId: 'button.primary', controlId: 'color', scope: 'global', value: '#123456', darkValue: '#abcdef' }]
    const before: string = JSON.stringify(theme)
    const minimal: ReturnType<typeof exportThemeCss> = exportThemeCss(theme)
    const explicit: ReturnType<typeof exportThemeCss> = exportThemeCss(theme, { syntax: 'vanilla', strategy: 'fully-explicit' })
    expect(minimal.css).not.toContain('.fi-btn.fi-outlined:hover')
    expect(explicit.css).toContain('.fi-btn.fi-outlined:hover')
    expect(explicit.css).toContain('color: #123456 !important')
    expect(explicit.css).toContain('color: #abcdef !important')
    expect(explicit.errors).toEqual([])
    expect(JSON.stringify(theme)).toBe(before)
  })

  for (const strategy of ['minimal', 'fully-explicit'] as const) it(`compiles utility-oriented ${strategy} chart values with the installed Tailwind baseline`, async (): Promise<void> => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.overrides = [
      { targetId: 'dashboard.chart', controlId: 'line-tension', scope: 'global', value: 0.25, darkValue: 0.75 },
      { targetId: 'dashboard.chart', controlId: 'grid-color', scope: 'global', value: '#123456', darkValue: '#abcdef' },
      { targetId: 'dashboard.chart', controlId: 'point-style', scope: 'global', value: 'triangle' },
    ]
    const result: ReturnType<typeof exportThemeCss> = exportThemeCss(theme, { syntax: 'tailwind', strategy })
    expect(result.errors).toEqual([])
    expect(result.css).toContain('@utility ftb-')
    expect(result.css).toContain('@apply ftb-')
    expect(result.css).not.toMatch(/\.fi-wi-chart[^{}]*\{\s*(?:color|--chart-)/)
    const compiler: Awaited<ReturnType<typeof compile>> = await compile(result.css)
    const css: string = compiler.build([])
    expect(css).toContain('--chart-line-tension: 0.25')
    expect(css).toContain('--chart-line-tension: 0.75')
    expect(css).toContain('--chart-point-style: triangle')
    expect(css).toContain('#123456 !important')
    expect(css).toContain('#abcdef !important')
    expect(css).not.toMatch(/datasets|chart-type|yAxisID/)
  })

  it('rejects unknown export options rather than silently selecting another syntax', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    expect((): void => { exportThemeCss(theme, { syntax: 'scss', strategy: 'minimal' }) }).toThrow('invalid_export_options')
    expect((): void => { exportThemeCss(theme, { syntax: 'tailwind', strategy: 'other' }) }).toThrow('invalid_export_options')
  })

  it('reports unsupported semantic transformations explicitly and never emits unsafe custom CSS', (): void => {
    const theme: ThemeStateCurrent = createDefaultCurrentThemeState()
    theme.overrides = [{ targetId: 'unknown.target', controlId: 'background', scope: 'global', value: '#123456' }]
    const result: ReturnType<typeof exportThemeCss> = exportThemeCss(theme, { syntax: 'tailwind', strategy: 'minimal' })
    expect(result.warnings.join(' ')).toContain('Unsupported semantic override')
    expect(result.css).not.toContain('unknown.target')
    theme.overrides = []
    theme.customCss = '.unsafe { background: url(https://example.test/x); }'
    expect(exportThemeCss(theme, { syntax: 'tailwind', strategy: 'minimal' }).errors.length).toBeGreaterThan(0)
  })
})
