<script setup lang="ts">
import type {
  SemanticComponentReset,
  SemanticComponentValueChange,
} from './semantic-component-controls.dto'
import type {
  SemanticComponentControlsProps,
  SemanticComponentRow,
} from './semantic-component-controls.model'
import ColorField from '@/components/ColorField.vue'
import ModeValueLink from './ModeValueLink.vue'
import type { ModeLinkTarget } from '@/models/mode-link-target.model'
import { computed, type ComputedRef } from 'vue'
import { useColorFieldResets } from '@/composables/use-color-field-resets'
import PaddingHierarchyPanel from './PaddingHierarchyPanel.vue'
import type { PaddingMutation, PaddingReadResult, PaddingContext } from '@/models/padding.model'
import type { RegistryPaddingTarget } from '@/models/padding-registry.model'
import type { ThemeMode } from '@/models/foundations.model'
import BorderEdgeControls from '@/components/BorderEdgeControls.vue'
import ThemeValueLock from '@/components/ThemeValueLock.vue'
import { semanticLockIdentity } from '@/utils/theme-lock-adapters'

const props = defineProps<SemanticComponentControlsProps & { activeMode?: ThemeMode; paddingTargets?: readonly RegistryPaddingTarget[]; paddingRead?: (request: { targetId: string; selectedContext: PaddingContext }) => PaddingReadResult; paddingSet?: (mutation: PaddingMutation & { operation: 'set' }) => void; paddingReset?: (mutation: PaddingMutation & { operation: 'reset' }) => void }>()

const emit: {
  (event: 'set-value', change: SemanticComponentValueChange): void
  (event: 'set-text-value', change: SemanticComponentValueChange): void
  (event: 'reset', change: SemanticComponentReset): void
  (event: 'reset-text', change: SemanticComponentReset): void
} = defineEmits<{
  'set-value': [change: SemanticComponentValueChange]
  'set-text-value': [change: SemanticComponentValueChange]
  reset: [change: SemanticComponentReset]
  'reset-text': [change: SemanticComponentReset]
}>()
const { resetKeys, resetField } = useColorFieldResets()
const borderRows = computed(() => props.rows.filter((row) => row.scope !== 'variant'))
const textRows: ComputedRef<ReadonlyArray<SemanticComponentRow>> = computed((): ReadonlyArray<SemanticComponentRow> => props.textRows ?? [])
function textTargetLabel(row: SemanticComponentRow): string { return row.targetLabel ?? 'Product name' }
function textFieldPrefix(row: SemanticComponentRow): string { return row.fieldId ?? 'product-name' }
function linkTarget(row: SemanticComponentRow): ModeLinkTarget { const { mode: _mode, ...request } = row.request; return { kind: 'semantic', scope: row.scope, ...request } }

function setValue(row: SemanticComponentRow, event: Event): void {
  emit('set-value', { row, event })
}

function resetValue(row: SemanticComponentRow): void {
  resetField(row.scope)
  emit('reset', { row })
}
</script>

<template>
  <section
    id="editor-panel-components"
    class="component-controls grid gap-4"
    role="tabpanel"
    tabindex="0"
    aria-labelledby="editor-tab-components"
    data-editor-target="form.product-name"
    data-editor-section="components"
  >
    <h2 id="component-controls-heading">Component controls</h2>
    <p>Product name input · <code>.fi-fo-text-input .fi-input</code> · background color</p>
    <fieldset class="editor-control-surface gap-2">
      <legend>Global → Component → Variant → State</legend>
      <div
        v-for="row in rows"
        :key="row.scope"
        class="component-control-row editor-control-row grid grid-cols-1 gap-2 md:grid-cols-[minmax(10rem,1fr)_minmax(12rem,2fr)_auto_auto]"
      >
         <div class="flex items-start gap-2"><ThemeValueLock path="" :identity="semanticLockIdentity({ ...row.request, scope: row.scope }, props.activeMode ?? 'light')" :mode="props.activeMode ?? 'light'" :label="`Product name ${row.label} background`" /><ColorField :id="`product-name-${row.scope}-background`" :label="`Product name ${row.label} background`" :visible-label="`Product name ${row.scope} background`" :text-label="`Product name ${row.scope} background`" :value="row.value" :effective-value="row.value" profile="hex6" :context-key="`${activeThemeId ?? ''}:${props.activeMode ?? 'light'}:${row.scope}:${row.request.targetId}`" :status-id="`product-name-${row.scope}-status`" :reset-key="resetKeys[row.scope]" @input="setValue(row, $event)" /></div>
        <span :id="`product-name-${row.scope}-status`" role="status" :data-theme-source="row.source">{{
          row.explicit ? `Explicit (${row.source})` : `Inherited from ${row.source}`
        }}</span>
        <ModeValueLink :target="linkTarget(row)" />
        <button
          type="button"
          :aria-label="`Reset Product name ${row.scope} background`"
          @click="resetValue(row)"
        >
          Reset to inherit
        </button>
      </div>
    </fieldset>
    <fieldset v-if="textRows.length" class="editor-control-surface gap-2">
       <legend>Semantic text color · Global → Component → Variant → State</legend>
       <div v-for="row in textRows" :key="`text-${row.request.targetId}-${row.scope}`" class="component-control-row editor-control-row grid grid-cols-1 gap-2 md:grid-cols-[minmax(10rem,1fr)_minmax(12rem,2fr)_auto_auto]">
         <div class="flex items-start gap-2"><ThemeValueLock path="" :identity="semanticLockIdentity({ ...row.request, scope: row.scope }, props.activeMode ?? 'light')" :mode="props.activeMode ?? 'light'" :label="`${textTargetLabel(row)} ${row.label} text color`" /><ColorField :id="`${textFieldPrefix(row)}-${row.scope}-color`" :label="`${textTargetLabel(row)} ${row.label} text color`" :visible-label="`${textTargetLabel(row)} ${row.scope} text color`" :text-label="`${textTargetLabel(row)} ${row.scope} text color`" :value="row.value" :effective-value="row.value" profile="hex6" :context-key="`${activeThemeId ?? ''}:${props.activeMode ?? 'light'}:${row.request.targetId}:${row.scope}:color`" :status-id="`${textFieldPrefix(row)}-${row.scope}-text-status`" :reset-key="resetKeys[`text-${row.request.targetId}-${row.scope}`]" @input="emit('set-text-value', { row, event: $event })" /></div>
        <span :id="`${textFieldPrefix(row)}-${row.scope}-text-status`" role="status" :data-theme-source="row.source">{{ row.explicit ? `Explicit (${row.source})` : `Inherited from ${row.source}` }}</span>
        <ModeValueLink :target="linkTarget(row)" />
          <button type="button" :aria-label="`Reset ${textTargetLabel(row)} ${row.scope} text color`" @click="emit('reset-text', { row })">Reset to inherit</button>
      </div>
    </fieldset>
    <p class="text-sm text-zinc-500">Variant border overrides are unavailable because the preview does not expose a verified variant selector for this input.</p>
    <PaddingHierarchyPanel v-if="paddingTargets && paddingRead && paddingSet && paddingReset" :targets="paddingTargets" :read="paddingRead" :set="paddingSet" :reset="paddingReset" />
      <BorderEdgeControls
        v-for="row in borderRows"
        :key="`border-${row.scope}`"
          target-id="form.product-name"
          :active-mode="props.activeMode ?? 'light'"
          :scope="row.scope"
          :component-id="row.request.componentId"
          :variant-id="row.request.variantId"
          :state-id="row.request.stateId"
          :label="`Semantic ${row.label.toLowerCase()} border`"
      />
  </section>
</template>
