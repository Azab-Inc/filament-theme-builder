<script setup lang="ts">
import { reactive } from 'vue'
import FoundationsPanel from '@/components/FoundationsPanel.vue'
import BrandingSettingsPanel from './BrandingSettingsPanel.vue'
import IconPackConfigurationPanel from './IconPackConfigurationPanel.vue'
import SemanticComponentControls from './SemanticComponentControls.vue'
import AdvancedRawInspector from './AdvancedRawInspector.vue'
import AdvancedCustomCssPanel from './AdvancedCustomCssPanel.vue'
import CoveragePanel from './CoveragePanel.vue'
import type { CoverageManifestResult } from '@/models/coverage-manifest-result.model'
import { loadCoverageManifest } from '@/utils/coverage-manifest-source'
import type { BuilderShellModel } from '@/models/builder-shell.model'

const props = defineProps<{ shell: BuilderShellModel }>()
const shell = reactive(props.shell)
const coverageManifest: CoverageManifestResult = loadCoverageManifest()
</script>

<template>
  <section v-show="shell.selectedEditorSection === 'foundations'" id="editor-panel-foundations" class="foundations grid gap-4" role="tabpanel" tabindex="0" aria-labelledby="editor-tab-foundations" data-editor-section="foundations" data-tour="foundations">
    <FoundationsPanel :shell="props.shell" />
  </section>
  <BrandingSettingsPanel :active="shell.selectedEditorSection === 'branding'" :branding="shell.theme.theme.branding" :upload-errors="shell.uploadErrors" @change-branding="shell.applyBrandingChange" @upload-asset="shell.uploadBrandingAsset($event.setting, $event.event)" @set-brand-typography="shell.setBrandTypography" @set-custom-brand-typography="shell.setCustomBrandTypography" @reset-branding="shell.theme.resetBranding" />
  <IconPackConfigurationPanel :active="shell.selectedEditorSection === 'icons'" :configuration="shell.theme.theme.icons" :pack-names="shell.iconPackNames" :resource-keys="shell.resourceIconKeys" :icon-options="shell.iconOptions" :previews="shell.iconPreviews" @change-pack="shell.setIconPack" @change-override="shell.setIconOverride($event.key, $event.value)" @reset-override="shell.theme.resetSemanticResourceIcon" @reset-configuration="shell.theme.resetIconConfiguration" />
  <SemanticComponentControls :key="shell.theme.activeThemeId" v-show="shell.selectedEditorSection === 'components'" :visible="shell.selectedEditorSection === 'components'" :preview-frame="shell.iframe" :chart-inventory="shell.chartInventory" :active-theme-id="shell.theme.activeThemeId" :active-mode="shell.activeMode" :rows="shell.productNameRows" :text-rows="shell.productNameTextRows" :padding-targets="shell.inspectorRegistry.entries.flatMap((entry) => entry.paddingTargets ?? [])" :padding-read="shell.theme.readPadding" :padding-set="shell.theme.setPadding" :padding-reset="shell.theme.resetPadding" @set-value="shell.setProductNameValue($event.row, $event.event)" @set-text-value="shell.setProductNameTextValue($event.row, $event.event)" @reset="shell.resetProductNameValue($event.row)" @reset-text="shell.resetProductNameTextValue($event.row)" />
  <AdvancedCustomCssPanel :active="shell.selectedEditorSection === 'advanced'" :value="shell.customCssDraft" :error="shell.customCssError" :max-length="shell.customCssMaxLength" @input="shell.setCustomCssDraft" @reset="shell.resetCustomCss" />
  <section v-show="shell.selectedEditorSection === 'coverage'" id="editor-panel-coverage" class="coverage-editor-section" role="tabpanel" tabindex="0" aria-labelledby="editor-tab-coverage" data-editor-section="coverage">
    <CoveragePanel :model="coverageManifest" />
  </section>
  <AdvancedRawInspector :evidence="shell.inspector.selectedInspectorEvidence" :visible="Boolean(shell.inspector.selectedInspectorEvidence && shell.selectedEditorSection === 'inspector')" :active-theme-id="shell.theme.activeThemeId" :active-mode="shell.activeMode" :selector="shell.rawSelector" :state="shell.rawInspectorState" :selector-error="shell.rawSelectorError" :selector-classification="shell.rawSelectorClassification" :properties="shell.rawProperties" :font-choices="shell.fontChoices" :property-value="(property) => shell.rawPropertyValue(property, shell.activeMode)" :unique-element-id="shell.uniqueElementId" :unique-element-id-error="shell.uniqueElementIdError" :unique-element-id-available="shell.uniqueElementIdAvailable" :unique-element-id-enabled="shell.uniqueElementIdEnabled" @choose-target="shell.chooseRawTarget" @choose-chart-target="shell.chooseChartInspectorTarget" @set-selector="shell.setRawSelector" @set-state="shell.setRawInspectorState" @set-property="shell.setRawProperty" @set-properties="shell.setRawProperties" @reset-property="shell.resetRawProperty" @reset-properties="shell.resetRawProperties" @reset-override="shell.resetRawOverride" @toggle-unique-element-id="shell.toggleUniqueElementId" @set-unique-element-id="shell.setUniqueElementId" />
</template>
