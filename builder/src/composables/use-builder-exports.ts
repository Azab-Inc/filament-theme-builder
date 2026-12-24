import type { BuilderState } from './use-builder-state'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'
import { exportIconConfigurationPhp } from '@/utils/icon-export'
import { exportPanelBrandingJson, exportPanelProviderBrandingPhp } from '@/utils/panel-branding-export'
import { exportThemeCss } from '@/utils/theme-css-export'
import { downloadFile } from '@/utils/file-download'
import { useExportClipboard } from './use-export-clipboard'
import { useChartExports } from './use-chart-exports'

export function useBuilderExports(state: BuilderState) {
  const clipboard: ReturnType<typeof useExportClipboard> = useExportClipboard()
  const chartExports: ReturnType<typeof useChartExports> = useChartExports(state)
  function exportCanonicalJson(): void { downloadFile('filament-theme.json', JSON.stringify(serializeCanonicalTheme(state.theme.theme), null, 2), 'application/json') }
  function exportIconPhp(): void { downloadFile('filament-panel-icon-config.php', exportIconConfigurationPhp(state.theme.theme.icons), 'text/plain') }
  function exportBrandingJson(): void { downloadFile('filament-panel-branding.json', exportPanelBrandingJson(state.theme.theme.branding), 'application/json') }
  function brandingPhp(): string { return exportPanelProviderBrandingPhp(state.theme.theme.branding) }
  function exportBrandingPhp(): void { downloadFile('filament-panel-branding.php', brandingPhp(), 'text/plain') }
  async function copyBrandingPhp(): Promise<void> {
    const output: string = brandingPhp()
    state.exportStatus.value = await clipboard.copy(output) ? 'PanelProvider branding config copied to clipboard.' : 'Copy failed; use Export branding PHP instead.'
  }
  function cssLabel(): string { return state.exportSyntax.value === 'tailwind' ? 'Tailwind CSS' : 'Vanilla CSS' }
  function stylesheet(): ReturnType<typeof exportThemeCss> { return exportThemeCss(serializeCanonicalTheme(state.theme.theme), { syntax: state.exportSyntax.value, strategy: state.exportStrategy.value }) }
  function issues(result: ReturnType<typeof exportThemeCss>): string[] { return [...new Set([...result.errors, ...result.warnings])] }
  function errorMessage(error: unknown): string { return `${cssLabel()} export failed: ${error instanceof Error ? error.message : 'Unknown export error'}` }
  function exportVanillaThemeCss(): void {
    try { const result: ReturnType<typeof exportThemeCss> = stylesheet(); if (result.css) downloadFile(state.exportSyntax.value === 'tailwind' ? 'theme.tailwind.css' : 'theme.css', result.css, 'text/css'); state.exportStatus.value = issues(result).length ? `${cssLabel()} exported with warnings/errors: ${issues(result).join('; ')}` : `${cssLabel()} download started.` }
    catch (error) { state.exportStatus.value = errorMessage(error) }
  }
  async function copyVanillaThemeCss(): Promise<void> {
    let result: ReturnType<typeof exportThemeCss>
    try { result = stylesheet() } catch (error) { state.exportStatus.value = errorMessage(error); return }
    const status: string = issues(result).length ? `${cssLabel()} copied with warnings/errors: ${issues(result).join('; ')}` : `${cssLabel()} copied to clipboard.`
    if (!result.css) { state.exportStatus.value = `${cssLabel()} export failed: ${issues(result).join('; ')}`; return }
    state.exportStatus.value = await clipboard.copy(result.css) ? status : 'Copy failed; use Download CSS instead.'
  }
  return { ...chartExports, exportCanonicalJson, exportIconPhp, exportBrandingJson, exportBrandingPhp, copyBrandingPhp, exportVanillaThemeCss, copyVanillaThemeCss }
}
