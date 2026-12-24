import type { BuilderState } from './use-builder-state'
import type { ChartExportActions } from '@/models/chart-export-actions.model'
import type { ChartThemeState } from '@/models/chart-theme.model'
import { useExportClipboard } from '@/composables/use-export-clipboard'
import { CHART_CONFIG_FILENAME, CHART_GUIDANCE_FILENAME, CHART_MODE_SYNC_FILENAME, CHART_TRAIT_FILENAME } from '@/utils/chart-export-constants'
import { exportChartInstallationGuidance as renderChartInstallationGuidance } from '@/utils/chart-installation-guidance'
import { exportChartModeSyncJs as renderChartModeSyncJs } from '@/utils/chart-mode-sync-export'
import { exportChartPhpConfig as renderChartPhpConfig } from '@/utils/chart-php-config-export'
import { exportChartTraitPhp as renderChartTraitPhp } from '@/utils/chart-trait-export'
import { downloadFile } from '@/utils/file-download'

export function useChartExports(state: BuilderState): ChartExportActions {
  const clipboard: ReturnType<typeof useExportClipboard> = useExportClipboard()
  function charts(): ChartThemeState { return state.theme.theme.charts }
  function config(): string { return renderChartPhpConfig(charts()) }
  function trait(): string { return renderChartTraitPhp() }
  function modeSync(): string { return renderChartModeSyncJs(charts()) }
  function guidance(): string { return renderChartInstallationGuidance(charts()) }
  function download(label: string, filename: string, type: string, generate: () => string): void {
    try {
      downloadFile(filename, generate(), type)
      state.exportStatus.value = `${label} download started.`
    } catch (error: unknown) {
      state.exportStatus.value = `${label} export failed: ${error instanceof Error ? error.message : 'Unknown export error'}`
    }
  }
  async function copy(label: string, fallback: string, generate: () => string): Promise<void> {
    try {
      state.exportStatus.value = await clipboard.copy(generate()) ? `${label} copied to clipboard.` : `Copy failed; use ${fallback} instead.`
    } catch (error: unknown) {
      state.exportStatus.value = `${label} export failed: ${error instanceof Error ? error.message : 'Unknown export error'}`
    }
  }
  function exportChartConfig(): void { download('Chart PHP config', CHART_CONFIG_FILENAME, 'text/plain', config) }
  function copyChartConfig(): Promise<void> { return copy('Chart PHP config', 'Download chart PHP config', config) }
  function exportChartTrait(): void { download('Chart trait', CHART_TRAIT_FILENAME, 'text/plain', trait) }
  function copyChartTrait(): Promise<void> { return copy('Chart trait', 'Download chart trait', trait) }
  function exportChartModeSync(): void { download('Chart mode-sync script', CHART_MODE_SYNC_FILENAME, 'text/javascript', modeSync) }
  function copyChartModeSync(): Promise<void> { return copy('Chart mode-sync script', 'Download chart mode-sync script', modeSync) }
  function exportChartGuidance(): void { download('Chart installation guidance', CHART_GUIDANCE_FILENAME, 'text/plain', guidance) }
  function copyChartGuidance(): Promise<void> { return copy('Chart installation guidance', 'Download chart installation guidance', guidance) }
  return { exportChartConfig, copyChartConfig, exportChartTrait, copyChartTrait, exportChartModeSync, copyChartModeSync, exportChartGuidance, copyChartGuidance }
}
