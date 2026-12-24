import type { ChartThemeState } from '@/models/chart-theme.model'

export const sampleChartExportState: ChartThemeState = {
  'zeta-chart': {
    type: 'bar',
    series: {
      '1': {
        label: "Bob's chart",
        light: { border: '#223344' },
        dark: { background: 'rgba(1, 2, 3, 0.5)' },
      },
      '0': { light: { background: '#112233', pointBackground: '#334455' } },
    },
  },
  'alpha-chart': { type: 'line' },
}

export const sampleExportConfigArray: Record<string, unknown> = {
  schemaVersion: 1,
  charts: {
    'alpha-chart': { type: 'line' },
    'zeta-chart': {
      type: 'bar',
      series: {
        0: { light: { background: '#112233', pointBackground: '#334455' } },
        1: {
          label: "Bob's chart",
          light: { border: '#223344' },
          dark: { background: 'rgba(1, 2, 3, 0.5)' },
        },
      },
    },
  },
}
