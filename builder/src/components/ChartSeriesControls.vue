<script setup lang="ts">
import type { ChartInventoryEntry, ChartSeriesColorField as ChartSeriesColorFieldId } from '@/models/chart-theme.model'
import type { ThemeMode } from '@/models/foundations.model'
import { CHART_SERIES_COLOR_FIELDS } from '@/utils/chart-theme-constants'
import { chartColorFieldApplies } from '@/utils/chart-theme-validation'
import ChartSeriesColorField from '@/components/ChartSeriesColorField.vue'

const props: { readonly chart: ChartInventoryEntry; readonly activeMode: ThemeMode } = defineProps<{ chart: ChartInventoryEntry; activeMode: ThemeMode }>()
function fields(): readonly ChartSeriesColorFieldId[] {
  return CHART_SERIES_COLOR_FIELDS.filter((field: ChartSeriesColorFieldId): boolean => chartColorFieldApplies(props.chart.type, field))
}
</script>

<template>
  <fieldset class="grid min-w-0 gap-2">
    <legend>Series palette</legend>
    <p v-if="chart.series.length === 0" role="status">No datasets were discovered for {{ chart.key }}.</p>
    <fieldset v-for="series in chart.series" :key="series.index" class="grid min-w-0 gap-1" :data-chart-series-index="series.index" :data-chart-inspector-target-control="`chart.series.${series.index}`" :data-chart-target-chart-key="chart.key" tabindex="-1">
      <legend>Series {{ series.index }}: {{ series.label || 'Unlabelled' }}</legend>
      <p>Label guard: {{ series.label || 'none' }} · dataset shape: {{ series.shape }}</p>
      <ChartSeriesColorField v-for="field in fields()" :key="field" :chart-key="chart.key" :series="series" :field="field" :active-mode="activeMode" />
    </fieldset>
  </fieldset>
</template>
