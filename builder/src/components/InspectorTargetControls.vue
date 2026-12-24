<script setup lang="ts">
import { computed } from 'vue'
import type { InspectorTargetEvidence } from '@/models/inspector-target-evidence.model'
import type { ChartInspectorTarget } from '@/models/chart-inspector-target.model'
import type { ChartInspectorTargetChoice } from '@/models/chart-inspector-target-choice.model'
import { chartInspectorTargetChoice } from '@/utils/chart-inspector-targets'

const props = defineProps<{ evidence?: InspectorTargetEvidence | null; selector: string }>()
const emit: ReturnType<typeof defineEmits> = defineEmits<{ choose: [selector: string]; 'choose-chart-target': [target: ChartInspectorTargetChoice] }>()
const options = computed(() => {
  const values = [{ label: 'Picked element', selector: props.evidence?.targetSelector ?? '' }]
  if (props.evidence?.targetScope?.kind.startsWith('table-')) {
    values.push(...[
      ['Header cells', '.fi-ta-header-cell'], ['Body cells', '.fi-ta-cell'], ['Rows', '.fi-ta-row'],
      ['Table surface', '.fi-ta'], ['Table container', '.fi-ta-ctn'], ['Table heading surface', '.fi-ta-header'],
    ].map(([label, selector]) => ({ label: label!, selector: selector! })))
    if (props.evidence.targetScope.kind === 'table-column') {
      const index = props.evidence.targetScope.columnIndex
      values.push({ label: `Column ${index} — header and body`, selector: `.fi-ta :is(.fi-ta-header-cell, .fi-ta-cell):nth-child(${index})` })
    }
  }
  values.push(...(props.evidence?.surfaces ?? []))
  return values.filter((value, index) => value.selector && values.findIndex((candidate) => candidate.selector === value.selector) === index)
})
function chooseChartTarget(target: ChartInspectorTarget): void {
  emit('choose-chart-target', chartInspectorTargetChoice(target))
}
</script>

<template>
  <div class="grid gap-2">
    <label for="inspector-target-scope">Edit target</label>
    <select id="inspector-target-scope" aria-label="Inspector target scope" :value="selector" :disabled="options.length === 0" @change="emit('choose', ($event.target as HTMLSelectElement).value)">
      <option v-if="!options.some((option) => option.selector === selector)" :value="selector">{{ selector ? 'Custom selector' : 'No target picked' }}</option>
      <option v-for="option in options" :key="option.selector" :value="option.selector">{{ option.label }}</option>
    </select>
    <p v-if="!selector" class="text-sm">Turn on Inspector in the toolbar, then click a Filament element in the preview.</p>
    <p v-if="evidence?.targetScope?.kind === 'table-column'" class="text-sm">Column positions include selection and action columns. This styles the same position in matching Filament tables.</p>
    <fieldset v-if="evidence?.chartTargets?.length" class="grid gap-2" data-inspector-chart-targets>
      <legend>Chart targets</legend>
      <p class="text-sm">Canvas-drawn points, bars, and arcs are not individual DOM targets. Choose a structured chart target to open its matching controls.</p>
      <div class="grid gap-1 justify-items-start">
        <button
          v-for="target in evidence.chartTargets"
          :key="`${target.chartKey ?? ''}:${target.id}`"
          type="button"
          :data-chart-inspector-target="target.id"
          :data-chart-target-chart-key="target.chartKey"
          @click="chooseChartTarget(target)"
        >{{ target.label }}</button>
      </div>
    </fieldset>
  </div>
</template>
