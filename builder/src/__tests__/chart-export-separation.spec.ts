import { describe, expect, it } from 'vitest'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'
import { exportThemeCss } from '@/utils/theme-css-export'
import { exportChartPhpConfig } from '@/utils/chart-php-config-export'
import { exportChartTraitPhp } from '@/utils/chart-trait-export'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { sampleChartExportState } from './support/chart-export-test-data'

describe('chart CSS and PHP export separation', (): void => {
  it('keeps dataset colors and chart types out of CSS and CSS-only chart properties out of PHP', (): void => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    state.charts = sampleChartExportState
    state.overrides = [
      { targetId: 'dashboard.chart', controlId: 'background', scope: 'global', value: '#0f0f0f' },
      { targetId: 'dashboard.chart', controlId: 'line-tension', scope: 'global', value: 0.4 },
    ]
    const css: string = exportThemeCss(serializeCanonicalTheme(state), { syntax: 'vanilla', strategy: 'minimal' }).css
    expect(css).toContain('.fi-wi-chart-bg-color')
    expect(css).toContain('--chart-line-tension')
    expect(css).not.toContain('#112233')
    expect(css).not.toContain('#223344')
    expect(css).not.toContain('#334455')
    expect(css).not.toContain('rgba(1, 2, 3, 0.5)')
    expect(css).not.toMatch(/alpha-chart|zeta-chart|datasets|chart-type/i)

    const config: string = exportChartPhpConfig(state.charts)
    const trait: string = exportChartTraitPhp()
    for (const php of [config, trait]) {
      expect(php).not.toMatch(/--chart-|--stat-chart-|\.fi-wi-|fi-wi-chart-|line-tension|point-radius|bar-border-radius/)
    }
  })
})
