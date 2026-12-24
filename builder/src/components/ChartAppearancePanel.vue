<script setup lang="ts">
import { toRef, type Ref } from 'vue'
import type { ThemeMode } from '@/models/foundations.model'
import type { ChartAppearanceControl } from '@/models/chart-appearance-control.model'
import type { ChartInventoryEntry } from '@/models/chart-theme.model'
import ChartRendererPanel from '@/components/ChartRendererPanel.vue'
import { CHART_APPEARANCE_CONTROLS } from '@/registry/chart-appearance-catalog'
import { useChartPreviewTypes } from '@/composables/use-chart-preview-types'
import ChartAppearanceField from '@/components/ChartAppearanceField.vue'

const props: { activeMode: ThemeMode; previewFrame?: HTMLIFrameElement; chartInventory?: readonly ChartInventoryEntry[] } = defineProps<{ activeMode: ThemeMode; previewFrame?: HTMLIFrameElement; chartInventory?: readonly ChartInventoryEntry[] }>()
const frame: Ref<HTMLIFrameElement | undefined> = toRef(props, 'previewFrame')
const { types, selected, active }: ReturnType<typeof useChartPreviewTypes> = useChartPreviewTypes(frame)
const groups: readonly string[] = ['Surface', 'Geometry', 'Axes', 'Legend', 'Tooltip', 'Sparkline']
function controls(group: string): readonly ChartAppearanceControl[] { return CHART_APPEARANCE_CONTROLS.filter((control: ChartAppearanceControl): boolean => control.group === group) }
function targetIds(group: string): string | undefined {
  if (group === 'Surface') return 'chart.surface'
  if (group === 'Axes') return 'chart.axes.x chart.axes.y'
  if (group === 'Legend') return 'chart.legend'
  if (group === 'Tooltip') return 'chart.tooltip'
  return undefined
}
</script>

<template>
  <section class="editor-control-surface grid min-w-0 gap-4" aria-labelledby="chart-appearance-heading">
    <h3 id="chart-appearance-heading">Chart appearance</h3>
    <p>CSS appearance for chart widgets and stats sparklines. Fallback colors do not replace explicit series colors or PHP options. Chart types and series palettes require later integration.</p>
    <label v-if="types.length > 1" class="grid gap-1" for="chart-native-type">Inspect applicability for
      <select id="chart-native-type" v-model="selected"><option v-for="type in types" :key="type" :value="type">{{ type }} (native preview)</option></select>
    </label>
    <p v-else role="status">{{ active ? `Native preview type: ${active}` : 'Open the dashboard preview to detect the native chart type.' }}</p>
    <fieldset v-for="group in groups" :key="group" class="grid min-w-0 gap-3" :data-chart-inspector-target-control="targetIds(group)" :tabindex="targetIds(group) ? -1 : undefined">
      <legend>{{ group }}</legend>
      <ChartAppearanceField v-for="control in controls(group)" :key="`${control.targetId}:${control.id}`" :control="control" :active-mode="activeMode" :chart-type="active" />
    </fieldset>
    <ChartRendererPanel :inventory="props.chartInventory" :active-mode="activeMode" />
  </section>
</template>
