import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { useThemeStore } from '@/stores/theme'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeExportOptions } from '@/models/theme-export-options.model'
import type { ThemeExportProviderMode } from '@/models/theme-export-provider-mode.model'
import type { ThemeExportHandoffFeatures } from '@/models/theme-export-handoff-features.model'
import type { ThemeHandoffExportController } from '@/models/theme-handoff-export-controller.model'
import { serializeCanonicalTheme } from '@/utils/theme-serialization'
import { detectThemeExportHandoffFeatures } from '@/utils/theme-export-handoff-features'
import { exportPanelProviderSnippetPhp } from '@/utils/panel-provider-snippet'
import { exportPanelProviderCompleteExamplePhp } from '@/utils/panel-provider-example'
import { exportThemeInstallationGuidance } from '@/utils/theme-installation-guidance'
import { downloadFile } from '@/utils/file-download'
import { useExportClipboard } from '@/composables/use-export-clipboard'
import {
  THEME_INSTALLATION_GUIDANCE_FILENAME,
  THEME_PANEL_PROVIDER_EXAMPLE_FILENAME,
  THEME_PANEL_PROVIDER_SNIPPET_FILENAME,
} from '@/utils/theme-export-handoff-constants'

export function useThemeHandoffExport(
  syntax: Ref<ThemeExportOptions['syntax']>,
  strategy: Ref<ThemeExportOptions['strategy']>,
): ThemeHandoffExportController {
  const store: ReturnType<typeof useThemeStore> = useThemeStore()
  const clipboard: ReturnType<typeof useExportClipboard> = useExportClipboard()
  const mode: Ref<ThemeExportProviderMode> = ref('snippet')
  const status: Ref<string> = ref('')
  const theme: ComputedRef<ThemeStateCurrent> = computed((): ThemeStateCurrent => serializeCanonicalTheme(store.theme))
  const features: ComputedRef<ThemeExportHandoffFeatures> = computed((): ThemeExportHandoffFeatures => detectThemeExportHandoffFeatures(theme.value))
  const providerOutput: ComputedRef<string> = computed((): string => mode.value === 'snippet'
    ? exportPanelProviderSnippetPhp(theme.value)
    : exportPanelProviderCompleteExamplePhp(theme.value))
  const providerLabel: ComputedRef<string> = computed((): string => mode.value === 'snippet' ? 'PanelProvider snippet' : 'Complete AdminPanelProvider example')
  const providerFilename: ComputedRef<string> = computed((): string => mode.value === 'snippet'
    ? THEME_PANEL_PROVIDER_SNIPPET_FILENAME
    : THEME_PANEL_PROVIDER_EXAMPLE_FILENAME)
  const guidance: ComputedRef<string> = computed((): string => exportThemeInstallationGuidance(theme.value, { syntax: syntax.value, strategy: strategy.value }))
  async function copyProvider(): Promise<void> {
    status.value = await clipboard.copy(providerOutput.value) ? `${providerLabel.value} copied to clipboard.` : 'Copy failed; use Download instead.'
  }
  function downloadProvider(): void {
    downloadFile(providerFilename.value, providerOutput.value, 'text/plain')
    status.value = `${providerLabel.value} download started.`
  }
  async function copyGuidance(): Promise<void> {
    status.value = await clipboard.copy(guidance.value) ? 'Installation guidance copied to clipboard.' : 'Copy failed; use Download instead.'
  }
  function downloadGuidance(): void {
    downloadFile(THEME_INSTALLATION_GUIDANCE_FILENAME, guidance.value, 'text/plain')
    status.value = 'Installation guidance download started.'
  }
  return { mode, status, features, providerOutput, providerLabel, providerFilename, guidance, copyProvider, downloadProvider, copyGuidance, downloadGuidance }
}
