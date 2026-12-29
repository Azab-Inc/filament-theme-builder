import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { exportChartPhpConfig } from '@/utils/chart-php-config-export'
import { exportChartTraitPhp } from '@/utils/chart-trait-export'
import type { ChartThemeState } from '@/models/chart-theme.model'

type ConsumerResult = {
  type?: unknown
  defaultType?: unknown
  defaultData?: unknown
  data?: { labels?: unknown[]; datasets?: Array<Record<string, unknown>> }
  reports?: string[]
  assets?: string
  config?: Record<string, unknown>
  first?: { datasets?: Array<Record<string, unknown>> }
  second?: { datasets?: Array<Record<string, unknown>> }
}

const consumerCharts: ChartThemeState = {
  'revenue-orders': {
    type: 'bar',
    series: {
      '0': { label: 'Revenue (cents)', light: { background: '#112233', border: '#223344' }, dark: { border: '#aabbcc' } },
      '1': { light: { background: '#445566', hoverBackground: '#556677' } },
    },
  },
}

function runConsumer(scenario: string, charts: ChartThemeState): ConsumerResult {
  const directory: string = mkdtempSync(join(tmpdir(), 'ftb-chart-export-'))
  try {
    const traitPath: string = join(directory, 'InteractsWithFilamentThemeCharts.php')
    const configPath: string = join(directory, 'filament-theme-builder.php')
    writeFileSync(traitPath, exportChartTraitPhp())
    writeFileSync(configPath, exportChartPhpConfig(charts))
    expect(execFileSync('php', ['-l', traitPath], { encoding: 'utf8' })).toContain('No syntax errors detected')
    expect(execFileSync('php', ['-l', configPath], { encoding: 'utf8' })).toContain('No syntax errors detected')
    const fixture: string = join(process.cwd(), 'src/__tests__/fixtures/chart-export-consumer.php')
    return JSON.parse(execFileSync('php', [fixture, traitPath, configPath, scenario], { cwd: directory, encoding: 'utf8' })) as ConsumerResult
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

describe('generated chart PHP consumer contract', (): void => {
  it('emits valid PHP config shape and applies type without overwriting unrelated dataset data', (): void => {
    const configResult: ConsumerResult = runConsumer('config', consumerCharts)
    expect(configResult.config).toEqual({
      schemaVersion: 1,
      charts: {
        'revenue-orders': {
          type: 'bar',
          series: [
            { label: 'Revenue (cents)', light: { background: '#112233', border: '#223344' }, dark: { border: '#aabbcc' } },
            { light: { background: '#445566', hoverBackground: '#556677' } },
          ],
        },
      },
    })
    expect(configResult.assets).toBe('/assets/js/filament-theme-chart-mode-sync.js')
    expect(configResult.defaultType).toBe('line')
    expect(configResult.defaultData).toEqual({ labels: [], datasets: [] })
  })

  it('applies light colors and markers only to configured, label-matched series', (): void => {
    const result: ConsumerResult = runConsumer('valid', consumerCharts)
    expect(result.type).toBe('bar')
    expect(result.defaultType).toBe('line')
    expect(result.reports).toEqual([])
    const datasets: Array<Record<string, unknown>> = result.data?.datasets ?? []
    expect(datasets[0]).toMatchObject({ label: 'Revenue (cents)', data: [1, 2], custom: 'keep', backgroundColor: '#112233', borderColor: '#223344', ftbThemeChart: 'revenue-orders', ftbThemeSeries: 0 })
    expect(datasets[1]).toMatchObject({ label: 'Orders', data: [3, 4], backgroundColor: '#445566', hoverBackgroundColor: '#556677', ftbThemeChart: 'revenue-orders', ftbThemeSeries: 1 })
    expect(datasets[2]).toEqual({ label: 'Unconfigured', data: [5, 6], backgroundColor: '#abcdef' })
  })

  it('guards label mismatches, invalid types, invalid colors, stale schemas and invalid keys with reports', (): void => {
    const mismatch: ConsumerResult = runConsumer('label-mismatch', consumerCharts)
    expect(mismatch.data?.datasets?.[0]).toEqual({ label: 'Changed label', data: [1, 2], borderColor: '#000000', custom: 'keep' })
    expect(mismatch.data?.datasets?.[1]?.backgroundColor).toBe('#445566')
    expect(mismatch.reports).toContainEqual(expect.stringContaining('label mismatch'))

    const invalidType: ConsumerResult = runConsumer('invalid-type', consumerCharts)
    expect(invalidType.type).toBe('line')
    expect(invalidType.data?.datasets?.[0]?.backgroundColor).toBeUndefined()
    expect(invalidType.reports).toContainEqual(expect.stringContaining('Invalid chart type'))

  })

  it('rejects invalid colors and stale consumer schemas', (): void => {
    const invalidColor: ConsumerResult = runConsumer('invalid-color', consumerCharts)
    expect(invalidColor.data?.datasets?.[0]?.backgroundColor).toBeUndefined()
    expect(invalidColor.reports).toContainEqual(expect.stringContaining('Invalid series palette'))

    const stale: ConsumerResult = runConsumer('stale-schema', consumerCharts)
    expect(stale.type).toBe('line')
    expect(stale.data?.datasets?.[0]?.backgroundColor).toBeUndefined()
    expect(stale.reports).toContainEqual(expect.stringContaining('stale schemaVersion'))

  })

  it('rejects malformed chart keys and series indices', (): void => {
    const invalidKey: ConsumerResult = runConsumer('invalid-key', consumerCharts)
    expect(invalidKey.type).toBe('line')
    expect(invalidKey.data?.datasets?.[0]?.backgroundColor).toBeUndefined()
    expect(invalidKey.reports).toContainEqual(expect.stringContaining('Invalid chart key'))

    const invalidIndex: ConsumerResult = runConsumer('invalid-series-index', consumerCharts)
    expect(invalidIndex.type).toBe('line')
    expect(invalidIndex.data?.datasets?.[0]).toEqual({ label: 'Revenue (cents)', data: [1, 2], borderColor: '#000000', custom: 'keep' })
    expect(invalidIndex.reports).toContainEqual(expect.stringContaining('Invalid series index'))

  })

  it('rejects malformed series keys and tolerates missing configuration', (): void => {
    const invalidSeriesKey: ConsumerResult = runConsumer('invalid-series-key', consumerCharts)
    expect(invalidSeriesKey.type).toBe('line')
    expect(invalidSeriesKey.data?.datasets?.[0]).toEqual({ label: 'Revenue (cents)', data: [1, 2], borderColor: '#000000', custom: 'keep' })
    expect(invalidSeriesKey.reports).toContainEqual(expect.stringContaining('Invalid series index'))

    const missing: ConsumerResult = runConsumer('missing-config', consumerCharts)
    expect(missing.type).toBe('line')
    expect(missing.data?.datasets?.[0]?.backgroundColor).toBeUndefined()
    expect(missing.reports).toEqual([])
  })

  it('keeps dark-only palettes in the light render state, marks datasets for mode sync, and is idempotent', (): void => {
    const darkOnly: ConsumerResult = runConsumer('dark-only', consumerCharts)
    expect(darkOnly.data?.datasets?.[0]?.backgroundColor).toBeUndefined()
    expect(darkOnly.data?.datasets?.[0]).toMatchObject({ borderColor: '#000000', ftbThemeChart: 'revenue-orders', ftbThemeSeries: 0 })
    expect(darkOnly.reports).toEqual([])

    const idempotent: ConsumerResult = runConsumer('idempotent', consumerCharts)
    expect(idempotent.second).toEqual(idempotent.first)
    expect(idempotent.reports).toEqual([])
  })
})
