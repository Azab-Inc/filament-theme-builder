import type { BuilderState } from './use-builder-state'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'
import { exportIconConfigurationPhp } from '@/utils/icon-export'
import { exportPanelBrandingJson, exportPanelProviderBrandingPhp } from '@/utils/panel-branding-export'
import { exportThemeCss } from '@/utils/theme-css-export'
import { downloadFile } from '@/utils/file-download'

export function useBuilderExports(state: BuilderState) {
  function exportCanonicalJson(): void { downloadFile('filament-theme.json', JSON.stringify(serializeCanonicalTheme(state.theme.theme), null, 2), 'application/json') }
  function exportIconPhp(): void { downloadFile('filament-panel-icon-config.php', exportIconConfigurationPhp(state.theme.theme.icons), 'text/plain') }
  function exportBrandingJson(): void { downloadFile('filament-panel-branding.json', exportPanelBrandingJson(state.theme.theme.branding), 'application/json') }
  function brandingPhp(): string { return exportPanelProviderBrandingPhp(state.theme.theme.branding) }
  function exportBrandingPhp(): void { downloadFile('filament-panel-branding.php', brandingPhp(), 'text/plain') }
  async function copyBrandingPhp(): Promise<void> {
    const status: string = 'PanelProvider branding config copied to clipboard.'
    const output: string = brandingPhp()
    try { await navigator.clipboard.writeText(output); state.exportStatus.value = status } catch {
      const textarea: HTMLTextAreaElement = document.createElement('textarea'); textarea.value = output; textarea.setAttribute('readonly', ''); textarea.style.position = 'fixed'; textarea.style.opacity = '0'; document.body.append(textarea); textarea.select()
      state.exportStatus.value = document.execCommand('copy') ? status : 'Copy failed; use Export branding PHP instead.'; textarea.remove()
    }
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
    try { await navigator.clipboard.writeText(result.css); state.exportStatus.value = status } catch {
      const textarea = document.createElement('textarea'); textarea.value = result.css; textarea.setAttribute('readonly', ''); textarea.style.position = 'fixed'; textarea.style.opacity = '0'; document.body.append(textarea); textarea.select()
      state.exportStatus.value = document.execCommand('copy') ? status : 'Copy failed; use Download CSS instead.'; textarea.remove()
    }
  }
  return { exportCanonicalJson, exportIconPhp, exportBrandingJson, exportBrandingPhp, copyBrandingPhp, exportVanillaThemeCss, copyVanillaThemeCss }
}
