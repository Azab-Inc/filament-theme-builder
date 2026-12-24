import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { exportChartPhpConfig } from '@/utils/chart-php-config-export'
import { exportChartTraitPhp } from '@/utils/chart-trait-export'
import { exportChartModeSyncJs } from '@/utils/chart-mode-sync-export'
import type { ChartThemeState } from '@/models/chart-theme.model'

const goldenCharts: ChartThemeState = {
  'revenue-orders': {
    type: 'bar',
    series: {
      '0': { label: 'Revenue (cents)', light: { background: '#112233', border: '#223344' }, dark: { border: '#aabbcc' } },
      '1': { light: { background: '#445566', hoverBackground: '#556677' } },
    },
  },
}

function fixture(name: string): string {
  return readFileSync(join(process.cwd(), '../demo/tests/Fixtures/Charts', name), 'utf8')
}

describe('committed chart export consumer fixtures', (): void => {
  it('stay byte-identical to the generated PHP config, trait and mode-sync script', (): void => {
    expect(exportChartTraitPhp()).toBe(fixture('InteractsWithFilamentThemeCharts.php'))
    expect(exportChartPhpConfig(goldenCharts)).toBe(fixture('filament-theme-builder.php'))
    expect(exportChartModeSyncJs(goldenCharts)).toBe(fixture('filament-theme-chart-mode-sync.js'))
  })
})
