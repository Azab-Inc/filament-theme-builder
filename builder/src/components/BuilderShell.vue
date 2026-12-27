<script setup lang="ts">
import { computed, provide, reactive, ref, type Ref } from 'vue'
import type { ModeLinkTarget } from '@/models/mode-link-target.model'
import { PALETTE_NAMES, PALETTE_SHADES } from '@/models/foundations.model'
import EditorToolbar from '@/components/EditorToolbar.vue'
import PreviewFrame from '@/components/PreviewFrame.vue'
import EditorWorkspace from '@/components/EditorWorkspace.vue'
import AnalyticsDisclosure from '@/components/AnalyticsDisclosure.vue'
import { useBuilderShell } from '@/composables/use-builder-shell'
import { useOnboardingTour } from '@/composables/use-onboarding-tour'

const previewUrl = import.meta.env.VITE_DEMO_URL ?? '/demo/admin'
const model = useBuilderShell(previewUrl)
const shell = reactive(model)
const previewReady = ref(false)
const analyticsDisclosure: Ref<InstanceType<typeof AnalyticsDisclosure> | null> = ref(null)
const analyticsEnabled: Ref<boolean> = ref(false)
function openPrivacySettings(): void { analyticsDisclosure.value?.openSettings() }
const tour = useOnboardingTour({ ready: () => previewReady.value && model.inspector.previewHandshakeReady.value })
function handlePreviewLoad(): void {
  shell.preview.onPreviewLoad()
  previewReady.value = !shell.preview.runtimeLoading
  window.dispatchEvent(new Event('ftb:preview-ready'))
}
function handlePreviewError(): void { previewReady.value = false }
provide('user-token-options', computed((previous?: string[]): string[] => {
  const tokens: typeof shell.theme.theme.foundations.userTokens = shell.theme.theme.foundations.userTokens
  const names: string[] = [...Object.keys(tokens.colors).map((name: string): string => `user.color.${name}`)]
  for (const [name, palette] of Object.entries(tokens.palettes)) {
    for (const shade of Object.keys(palette.shades)) names.push(`user.palette.${name}.${shade}`)
  }
  return previous && previous.length === names.length && names.every((name: string, index: number): boolean => previous[index] === name) ? previous : names
}))
provide('mode-link-binding', (target: ModeLinkTarget) => shell.theme.bindingForModeTarget(target, shell.activeMode))
provide('theme-color-values', computed((previous?: Record<string, string>): Record<string, string> => {
  const colors: Record<string, string> = {}
  for (const name of PALETTE_NAMES) for (const shade of PALETTE_SHADES) colors[`var(--ftb-palette-${name}-${shade})`] = shell.palettes[name].shades[shade] ?? shell.palettes[name].base
  const tokens = shell.theme.theme.foundations.userTokens
  for (const [name, pair] of Object.entries(tokens.colors)) colors[`user.color.${name}`] = pair[shell.activeMode] ?? pair.light
  for (const [name, palette] of Object.entries(tokens.palettes)) for (const shade of PALETTE_SHADES) colors[`user.palette.${name}.${shade}`] = palette.shades[shade][shell.activeMode] ?? palette.shades[shade].light
  // Whole-theme replacements also occur on unrelated spacing and history edits.
  if (previous && Object.keys(previous).length === Object.keys(colors).length && Object.keys(colors).every((key: string): boolean => previous[key] === colors[key])) return previous
  return colors
}))
</script>

<template>
  <main class="preview-shell">
    <a class="sr-only focus:not-sr-only" href="#builder-editor-panel">Skip to theme editor</a>
    <AnalyticsDisclosure ref="analyticsDisclosure" @enabled="analyticsEnabled = $event" />
    <EditorToolbar
      :primary-color="shell.primaryColor"
      :can-undo="shell.canUndo"
      :can-redo="shell.canRedo"
      :inspector-enabled="shell.inspector.inspectorEnabled"
      :inspector-status="!shell.inspector.inspectorEnabled ? 'Inspector disabled' : shell.inspector.inspectorResolution ? shell.inspector.inspectorResolution.breadcrumb : 'Inspector enabled'"
      :export-status="shell.exportStatus"
      :export-syntax="shell.exportSyntax"
      :export-strategy="shell.exportStrategy"
      :runtime-loading="shell.preview.runtimeLoading"
      :legacy-recovery-available="shell.theme.legacyRecoveryAvailable"
      :legacy-recovery-error="shell.theme.legacyRecoveryError"
      :themes="shell.theme.themes"
      :active-theme-id="shell.theme.activeThemeId"
      :active-mode="shell.activeMode"
      :storage-error="shell.theme.storageError"
      :analytics-enabled="analyticsEnabled"
      @privacy-settings="openPrivacySettings"
      @update:primary-color="shell.primaryColor = $event"
      @update:export-syntax="shell.exportSyntax = $event"
      @update:export-strategy="shell.exportStrategy = $event"
      @set-mode="shell.setMode"
      @export-canonical-json="shell.exportCanonicalJson"
      @copy-vanilla-theme-css="shell.copyVanillaThemeCss"
      @export-vanilla-theme-css="shell.exportVanillaThemeCss"
      @export-icon-php="shell.exportIconPhp"
       @export-branding-json="shell.exportBrandingJson"
       @copy-branding-php="shell.copyBrandingPhp"
       @export-branding-php="shell.exportBrandingPhp"
       @copy-chart-config="shell.copyChartConfig"
       @export-chart-config="shell.exportChartConfig"
       @copy-chart-trait="shell.copyChartTrait"
       @export-chart-trait="shell.exportChartTrait"
       @copy-chart-mode-sync="shell.copyChartModeSync"
       @export-chart-mode-sync="shell.exportChartModeSync"
       @copy-chart-guidance="shell.copyChartGuidance"
       @export-chart-guidance="shell.exportChartGuidance"
      @undo="shell.undo"
      @redo="shell.redo"
      @toggle-inspector="shell.inspector.toggleInspector"
      @restore-legacy-recovery="shell.restoreLegacyRecovery"
      @download-legacy-recovery="shell.downloadLegacyRecovery"
      @save="shell.theme.saveTheme"
      @create="shell.theme.createTheme"
      @open="shell.theme.openTheme"
      @rename="shell.theme.renameTheme"
      @duplicate="shell.theme.duplicateTheme"
      @delete="shell.theme.deleteTheme"
      @take-tour="tour.replay"
    />
    <PreviewFrame
      :iframe-src="shell.preview.iframeSrc"
      :stock-iframe-src="shell.preview.stockIframeSrc"
      :set-iframe="shell.setPreviewIframe"
      :on-preview-load="handlePreviewLoad"
      :on-preview-error="handlePreviewError"
    >
      <EditorWorkspace :shell="model" />
    </PreviewFrame>
  </main>
</template>
