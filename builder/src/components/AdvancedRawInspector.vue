<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import RawVisualProperties from './RawVisualProperties.vue'
import InspectorTargetControls from '@/components/InspectorTargetControls.vue'
import type { InspectorTargetEvidence } from '@/models/inspector-target-evidence.model'
import type { ThemeMode } from '@/models/foundations.model'
import type { ThemeScope } from '@/models/theme.model'
import type {
  RawPropertyChange,
  RawPropertyReset,
  RawSelectorChange,
} from './advanced-raw-inspector.dto'
import type { AdvancedRawInspectorProps } from './advanced-raw-inspector.model'
import type { ChartInspectorTargetChoice } from '@/models/chart-inspector-target-choice.model'
import type { InspectorVisualState } from '@/utils/raw-inspector-state'
import { selectorForInspectorState } from '@/utils/raw-inspector-state'
import { validateUniqueElementId } from '@/utils/unique-element-id-validation'
import { BORDER_TARGET_CATALOG, borderTargetMetadata } from '@/registry/border-target-catalog'
import BorderEdgeControls from '@/components/BorderEdgeControls.vue'
import RawBorderEdgeControls from '@/components/RawBorderEdgeControls.vue'
import type { RawPropertyBatchChange } from './advanced-raw-inspector.dto'
import ThemeValueLock from '@/components/ThemeValueLock.vue'

const props = defineProps<AdvancedRawInspectorProps & { activeMode?: ThemeMode; evidence?: InspectorTargetEvidence | null }>()
const uniqueElementIdDraft = ref(props.uniqueElementId ?? '')
const uniqueElementIdError = ref(props.uniqueElementIdError)
watch(() => props.uniqueElementId, (value) => { uniqueElementIdDraft.value = value ?? '' })
watch(() => props.uniqueElementIdError, (value) => {
  uniqueElementIdError.value = value
  if (value) uniqueElementIdDraft.value = props.uniqueElementId ?? ''
})
function updateUniqueElementId(event: Event): void {
  const value = (event.target as HTMLInputElement).value.trim()
  uniqueElementIdError.value = validateUniqueElementId(value) ?? undefined
  if (!uniqueElementIdError.value) emit('set-unique-element-id', event)
  else uniqueElementIdDraft.value = props.uniqueElementId ?? ''
}

const emit: ReturnType<typeof defineEmits> = defineEmits<{
  'set-selector': [change: RawSelectorChange]
  'set-property': [change: RawPropertyChange]
  'reset-property': [change: RawPropertyReset]
  'reset-override': []
  'set-properties': [change: RawPropertyBatchChange]
  'reset-properties': [properties: ReadonlyArray<import('@/models/raw-overrides.model').RawVisualProperty>]
  'set-state': [state: InspectorVisualState]
  'choose-target': [selector: string]
  'choose-chart-target': [target: ChartInspectorTargetChoice]
  'toggle-unique-element-id': [enabled: boolean]
  'set-unique-element-id': [event: Event]
}>()
const stateOptions = computed((): InspectorVisualState[] => (['default', 'hover', 'focus', 'selected'] as const).filter((state) => selectorForInspectorState(props.selector, state) !== null))
const semanticBorderContext = computed(() => {
  const candidates = [props.evidence?.targetSelector, props.selector, ...(props.evidence?.candidateSelectors ?? [])].filter((candidate): candidate is string => Boolean(candidate))
  const targetId = props.evidence?.targetId ?? (candidates.includes('.fi-section-content-ctn') ? 'surface.section' : BORDER_TARGET_CATALOG.find((target) => target.selectors.some((selector) => candidates.includes(selector)))?.targetId)
  if (!targetId || !borderTargetMetadata(targetId)) return null
  const scope: ThemeScope = props.evidence?.stateId ? 'state' : props.evidence?.variantId ? 'variant' : props.evidence?.componentId ? 'component' : 'global'
  return { targetId, scope, componentId: props.evidence?.componentId, variantId: props.evidence?.variantId, stateId: props.evidence?.stateId }
})
function chooseState(state: InspectorVisualState): void {
  const selector = selectorForInspectorState(props.selector, state)
  if (selector) emit('set-state', state)
}
function resetProperties(properties: ReadonlyArray<import('@/models/raw-overrides.model').RawVisualProperty>): void {
  emit('reset-properties', properties)
}
</script>

<template>
  <section
    v-if="visible"
    id="editor-panel-inspector"
    class="advanced-inspector grid gap-4"
    role="tabpanel"
    tabindex="0"
    aria-labelledby="editor-tab-inspector"
    data-advanced-inspector
    data-editor-section="inspector"
    data-clarity-mask="true"
  >
    <h2 id="advanced-inspector-heading">Advanced Inspector</h2>
    <InspectorTargetControls :evidence="evidence" :selector="selector" @choose="emit('choose-target', $event)" @choose-chart-target="emit('choose-chart-target', $event)" />
    <fieldset v-if="uniqueElementIdAvailable" class="editor-control-surface grid gap-2">
      <legend>Unique element targeting</legend>
      <label class="flex items-center gap-2" for="unique-element-id-toggle">
        <input id="unique-element-id-toggle" type="checkbox" role="switch" :checked="uniqueElementIdEnabled" @change="emit('toggle-unique-element-id', ($event.target as HTMLInputElement).checked)" />
        Unique element ID
      </label>
      <label for="unique-element-id">Element ID</label>
       <div class="flex items-start gap-2"><ThemeValueLock path="" :identity="`theme.uniqueElementIds.${uniqueElementIdDraft}:shared`" mode="shared" label="unique element ID assignment" /><input id="unique-element-id" :value="uniqueElementIdDraft" :disabled="!uniqueElementIdEnabled" :aria-invalid="uniqueElementIdError ? 'true' : undefined" :aria-describedby="uniqueElementIdError ? 'unique-element-id-error' : undefined" @input="updateUniqueElementId" /></div>
      <p v-if="uniqueElementIdError" id="unique-element-id-error" role="alert">{{ uniqueElementIdError }}</p>
    </fieldset>
    <BorderEdgeControls
      v-if="semanticBorderContext"
      :target-id="semanticBorderContext.targetId"
      :active-mode="props.activeMode ?? 'light'"
      :scope="semanticBorderContext.scope"
      :component-id="semanticBorderContext.componentId"
      :variant-id="semanticBorderContext.variantId"
      :state-id="semanticBorderContext.stateId"
      label="Semantic Inspector border"
    />
    <p>
      Raw visual overrides are validated typed properties and remain separate from Semantic
      controls.
    </p>
    <fieldset class="editor-control-surface gap-2">
      <legend>Raw element target</legend>
      <label for="raw-selector">Selector</label>
      <input
        id="raw-selector"
        name="raw-selector"
        autocomplete="off"
        spellcheck="false"
        aria-label="Raw element selector"
        :value="selector"
        :aria-invalid="selectorError ? 'true' : undefined"
        :aria-describedby="selectorError ? 'raw-selector-error' : undefined"
        @input="emit('set-selector', { event: $event })"
      />
      <p v-if="selectorClassification.quality === 'fragile'" role="alert" data-selector-warning>
        {{ selectorClassification.warning }}
      </p>
      <p v-if="selectorError" id="raw-selector-error" role="alert">{{ selectorError }}</p>
      <p v-else-if="selectorClassification.quality === 'stable'" role="status">
        Stable Filament selector proposed.
      </p>
      <p v-else-if="selectorClassification.quality === 'unavailable'" role="alert">
        No safe selector was detected.
      </p>
    </fieldset>
    <fieldset class="editor-control-surface grid-cols-2 gap-2" aria-label="Inspector state">
      <legend>Visual state</legend>
      <button v-for="state in stateOptions" :key="state" type="button" :aria-pressed="(props.state ?? 'default') === state" @click="chooseState(state)">
        {{ state[0]?.toUpperCase() }}{{ state.slice(1) }}
      </button>
    </fieldset>
    <RawVisualProperties v-bind="props" @set-property="emit('set-property', $event)" @reset-property="emit('reset-property', $event)" @reset-override="emit('reset-override')" />
    <RawBorderEdgeControls v-if="selector" :selector="selector" :active-mode="props.activeMode" :property-value="propertyValue" @set-properties="emit('set-properties', $event)" @reset-properties="resetProperties" />
  </section>
</template>
