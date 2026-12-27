<script setup lang="ts">
import { ref, type Ref } from 'vue'
import LocalThemeManager from '@/components/LocalThemeManager.vue'
import ThemePresetManager from '@/components/ThemePresetManager.vue'
import ThemeShareManager from '@/components/ThemeShareManager.vue'
import ThemeImportDialog from '@/components/ThemeImportDialog.vue'
import ThemePairingControl from '@/components/ThemePairingControl.vue'
import ColorField from '@/components/ColorField.vue'
import ModeValueLink from './ModeValueLink.vue'
import ToolbarMenu from '@/components/ToolbarMenu.vue'
import ToolbarIcon from '@/components/ToolbarIcon.vue'
import ToolbarModeToggle from '@/components/ToolbarModeToggle.vue'
import EditorHistoryControls from '@/components/EditorHistoryControls.vue'
import ThemeExportOptionsControls from '@/components/ThemeExportOptionsControls.vue'
import ChartExportControls from '@/components/ChartExportControls.vue'
import ThemeExportHandoffDialog from '@/components/ThemeExportHandoffDialog.vue'
import type { ThemeExportOptions } from '@/models/theme-export-options.model'
import { useThemeRelayImportHandoff } from '@/composables/use-theme-relay-import-handoff'
import type { LocalThemeRecord } from '@/models/local-theme.model'
import type { ThemeMode } from '@/models/foundations.model'
withDefaults(defineProps<{
  primaryColor: string
  canUndo: boolean
  canRedo: boolean
  inspectorEnabled: boolean
  inspectorStatus: string
  exportStatus: string
  exportSyntax?: ThemeExportOptions['syntax']
  exportStrategy?: ThemeExportOptions['strategy']
  runtimeLoading: boolean
  legacyRecoveryAvailable: boolean
  legacyRecoveryError: string | null
  themes?: ReadonlyArray<LocalThemeRecord>
  activeThemeId?: string
  activeMode: ThemeMode
  storageError?: string | null
  analyticsEnabled?: boolean
}>(), { themes: () => [], activeThemeId: '', storageError: null, exportSyntax: 'vanilla', exportStrategy: 'minimal', analyticsEnabled: false })

const emit: ReturnType<typeof defineEmits> = defineEmits<{
  'update:primaryColor': [color: string]
  'update:exportSyntax': [syntax: ThemeExportOptions['syntax']]
  'update:exportStrategy': [strategy: ThemeExportOptions['strategy']]
  'set-mode': [mode: ThemeMode]
  exportCanonicalJson: []
  copyVanillaThemeCss: []
  copyBrandingPhp: []
  exportVanillaThemeCss: []
  exportIconPhp: []
  exportBrandingJson: []
  exportBrandingPhp: []
  copyChartConfig: []
  exportChartConfig: []
  copyChartTrait: []
  exportChartTrait: []
  copyChartModeSync: []
  exportChartModeSync: []
  copyChartGuidance: []
  exportChartGuidance: []
  undo: []
  redo: []
  toggleInspector: []
  restoreLegacyRecovery: []
  downloadLegacyRecovery: []
  save: []
  create: []
  open: [id: string]
  rename: [id: string, name: string]
  duplicate: [id: string]
  delete: [id: string]
  takeTour: [source: HTMLElement]
  privacySettings: []
  close: []
}>()

function relayRename(id: string, name: string): void { emit('rename', id, name) }
const handoffDialog: Ref<{ open: () => void } | null> = ref<{ open: () => void } | null>(null)
function openHandoff(): void { handoffDialog.value?.open() }
const { dialog: importDialog, receive: receiveRelayImport }: ReturnType<typeof useThemeRelayImportHandoff> = useThemeRelayImportHandoff()
function updatePrimaryColor(event: Event): void {
  emit('update:primaryColor', (event.target as HTMLInputElement).value)
}
function replayTour(event: MouseEvent): void {
  const source = (event.currentTarget as HTMLElement).closest('details')?.querySelector('summary')
  if (source) emit('takeTour', source)
}
</script>

<template>
  <header class="preview-shell__header" data-tour="welcome">
    <div class="preview-shell__header-copy">
      <h1>Filament Theme Builder</h1>
      <p data-demo-notice data-tour="finish">Alpha v1.0.0</p>
    </div>
    <div
      class="preview-shell__header-controls toolbar-strip toolbar-icon-segments"
      data-editor-header-controls
    >
      <div class="toolbar-cluster toolbar-edit toolbar-align-compact">
        <ColorField
          id="toolbar-primary-color"
          label="Primary color"
          visible-label="Primary color"
          text-label="Primary color text"
          :value="primaryColor"
          :effective-value="primaryColor"
          profile="hex6"
          :context-key="activeThemeId"
          native-label="Primary color"
          :native-primary="true"
          :compact-trigger="true"
          @input="updatePrimaryColor"
        />
        <div class="toolbar-mode">
          <ModeValueLink
            :target="{ kind: 'palette-base', name: 'primary' }"
          /><ToolbarModeToggle
            :mode="activeMode"
            variant="segmented"
            @change="emit('set-mode', $event)"
          />
        </div>
      </div>
      <EditorHistoryControls
        :can-undo="canUndo"
        :can-redo="canRedo"
        :inspector-enabled="inspectorEnabled"
        @undo="emit('undo')"
        @redo="emit('redo')"
        @toggle-inspector="emit('toggleInspector')"
      />
      <div class="toolbar-cluster toolbar-delivery">
        <ToolbarMenu label="Tools" ariaLabel="Theme tools"
          ><button type="button" aria-label="Take a tour" @click="replayTour">
            Take a tour</button
          ><ThemeShareManager /><ThemePresetManager /><LocalThemeManager
            :themes="themes"
            :active-theme-id="activeThemeId"
            :storage-error="storageError"
            @save="emit('save')"
            @create="emit('create')"
            @open="emit('open', $event)"
            @rename="relayRename"
            @duplicate="emit('duplicate', $event)"
            @delete="emit('delete', $event)"
            @close="emit('close')" />
          <div class="toolbar-import">
            <ThemeImportDialog ref="importDialog" />
          </div>
          <ThemePairingControl
            :on-import-payload="receiveRelayImport" /><button
            v-if="analyticsEnabled"
            type="button"
            aria-label="Privacy settings"
            @click="emit('privacySettings')"
          >
            Privacy settings
          </button></ToolbarMenu
        ><ToolbarMenu label="Export" ariaLabel="Export actions">
          <div class="toolbar-menu__group" role="group" aria-label="Export handoff">
            <p class="toolbar-menu__group-label">Handoff</p>
            <button type="button" aria-label="Open export handoff" @click="openHandoff">Open export handoff</button>
          </div>
          <div class="toolbar-menu__group" role="group" aria-label="Theme exports">
            <p class="toolbar-menu__group-label">Theme</p>
            <button type="button" aria-label="Export theme JSON" @click="emit('exportCanonicalJson')">Export theme JSON</button>
            <ThemeExportOptionsControls :syntax="exportSyntax" :strategy="exportStrategy" @update:syntax="emit('update:exportSyntax', $event)" @update:strategy="emit('update:exportStrategy', $event)" />
            <button type="button" :aria-label="exportSyntax === 'tailwind' ? 'Copy Tailwind CSS' : 'Copy vanilla CSS'" @click="emit('copyVanillaThemeCss')">Copy theme CSS</button>
            <button type="button" :aria-label="exportSyntax === 'tailwind' ? 'Download Tailwind CSS' : 'Download vanilla CSS'" @click="emit('exportVanillaThemeCss')">Download theme CSS</button>
          </div>
          <div class="toolbar-menu__group" role="group" aria-label="Icon exports">
            <p class="toolbar-menu__group-label">Icons</p>
            <button type="button" aria-label="Export PanelProvider icon config" @click="emit('exportIconPhp')">Export icon PHP</button>
          </div>
          <div class="toolbar-menu__group" role="group" aria-label="Branding exports">
            <p class="toolbar-menu__group-label">Branding</p>
            <button type="button" aria-label="Export panel branding JSON" @click="emit('exportBrandingJson')">Export branding JSON</button>
            <button type="button" aria-label="Copy PanelProvider branding config" @click="emit('copyBrandingPhp')">Copy branding PHP</button>
            <button type="button" aria-label="Export PanelProvider branding config" @click="emit('exportBrandingPhp')">Download branding PHP</button>
          </div>
          <ChartExportControls
            @copy-chart-config="emit('copyChartConfig')"
            @export-chart-config="emit('exportChartConfig')"
            @copy-chart-trait="emit('copyChartTrait')"
            @export-chart-trait="emit('exportChartTrait')"
            @copy-chart-mode-sync="emit('copyChartModeSync')"
            @export-chart-mode-sync="emit('exportChartModeSync')"
            @copy-chart-guidance="emit('copyChartGuidance')"
            @export-chart-guidance="emit('exportChartGuidance')"
          />
        </ToolbarMenu
        ><button
          type="button"
          class="toolbar-primary-action"
          data-tour="save-theme"
          aria-label="Save theme"
          @click="emit('save')"
        >
          <ToolbarIcon name="save" />Save theme
        </button>
      </div>
    </div>
  </header>
  <p
    v-if="exportStatus"
    role="status"
    aria-label="Export status"
    aria-live="polite"
    data-export-status
  >
    {{ exportStatus }}
  </p>
  <p
    class="sr-only"
    role="status"
    aria-label="Inspector status"
    aria-live="polite"
    data-inspector-status
  >
    {{ inspectorStatus }}
  </p>
  <p
    v-if="runtimeLoading"
    role="status"
    aria-live="polite"
    data-preview-loading
  >
    Refreshing runtime preview…
  </p>
  <ThemeExportHandoffDialog
    ref="handoffDialog"
    :syntax="exportSyntax"
    :strategy="exportStrategy"
    @update:syntax="emit('update:exportSyntax', $event)"
    @update:strategy="emit('update:exportStrategy', $event)"
  />
  <aside v-if="legacyRecoveryAvailable" role="alert" class="legacy-recovery">
    <strong>Legacy customization archived.</strong>
    <span
      >Unversioned foundation values are ambiguous; restore marks non-default
      legacy values explicit.</span
    >
    <p v-if="legacyRecoveryError" role="status">{{ legacyRecoveryError }}</p>
    <button
      type="button"
      aria-label="Restore legacy customization"
      :disabled="!!legacyRecoveryError"
      @click="emit('restoreLegacyRecovery')"
    >
      Restore legacy customization
    </button>
    <button
      type="button"
      aria-label="Download archived legacy JSON"
      @click="emit('downloadLegacyRecovery')"
    >
      Download archived JSON
    </button>
  </aside>
</template>
