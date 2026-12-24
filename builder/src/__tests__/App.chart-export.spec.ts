import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import App from '../App.vue'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import type { ThemeStateCurrent } from '@/models/theme.model'
import { HEAVY_APP_TEST_TIMEOUT } from './support/heavy-app-timeout'
import { sampleChartExportState } from './support/chart-export-test-data'

const downloadFileMock: ReturnType<typeof vi.fn> = vi.hoisted((): ReturnType<typeof vi.fn> => vi.fn())

vi.mock('@/utils/file-download', (): { downloadFile: ReturnType<typeof vi.fn> } => ({ downloadFile: downloadFileMock }))

describe('App chart export actions', { timeout: HEAVY_APP_TEST_TIMEOUT }, (): void => {
  beforeEach((): void => {
    localStorage.clear()
    downloadFileMock.mockClear()
  })

  it('copies and downloads each chart export with the expected content', async (): Promise<void> => {
    const state: ThemeStateCurrent = createDefaultCurrentThemeState()
    state.charts = sampleChartExportState
    localStorage.setItem('ftb-theme', JSON.stringify(state))
    const writeText: ReturnType<typeof vi.fn> = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    const wrapper: VueWrapper = mount(App, { global: { plugins: [createPinia()] } })

    const copies: Array<{ label: string; includes: string }> = [
      { label: 'Copy chart PHP config', includes: "'alpha-chart' => [" },
      { label: 'Copy chart trait', includes: 'trait InteractsWithFilamentThemeCharts' },
      { label: 'Copy chart mode-sync script', includes: '__filamentThemeBuilderChartModeSync' },
      { label: 'Copy chart installation guidance', includes: 'Without the mode-sync script, series colors use the light palette in both modes.' },
    ]
    for (const entry of copies) {
      writeText.mockClear()
      await wrapper.get(`[aria-label="${entry.label}"]`).trigger('click')
      expect(writeText).toHaveBeenCalledOnce()
      expect(writeText.mock.calls[0]?.[0]).toContain(entry.includes)
      expect(wrapper.get('[data-export-status]').text()).toContain('copied to clipboard')
    }

    const downloads: Array<{ label: string; filename: string; type: string; includes: string }> = [
      { label: 'Download chart PHP config', filename: 'filament-theme-builder.php', type: 'text/plain', includes: "'zeta-chart' => [" },
      { label: 'Download chart trait', filename: 'InteractsWithFilamentThemeCharts.php', type: 'text/plain', includes: 'themeChartData(array $data, string $key): array' },
      { label: 'Download chart mode-sync script', filename: 'filament-theme-chart-mode-sync.js', type: 'text/javascript', includes: 'MutationObserver' },
      { label: 'Download chart installation guidance', filename: 'filament-theme-chart-guidance.txt', type: 'text/plain', includes: 'config/filament-theme-builder.php' },
    ]
    for (const entry of downloads) {
      downloadFileMock.mockClear()
      await wrapper.get(`[aria-label="${entry.label}"]`).trigger('click')
      expect(downloadFileMock).toHaveBeenCalledOnce()
      expect(downloadFileMock).toHaveBeenCalledWith(entry.filename, expect.stringContaining(entry.includes), entry.type)
      expect(wrapper.get('[data-export-status]').text()).toContain('download started')
    }
    wrapper.unmount()
  })

  it('shows the visible chart export guidance in the export menu', (): void => {
    const wrapper: VueWrapper = mount(App, { global: { plugins: [createPinia()] } })
    expect(wrapper.get('[data-chart-export-guidance]').text()).toContain('Without the mode-sync script, series colors use the light palette in both modes.')
    expect(wrapper.get('[data-chart-export-guidance]').text()).toContain('config/filament-theme-builder.php')
    wrapper.unmount()
  })
})
